import { useState, useEffect, useCallback, useRef } from 'react';
import {
  generateRoomCode,
  generatePeerId,
  createPeerConnection,
  createDataChannel,
  setupDataChannel,
  sendDataChannelMessage,
  createRoom,
  joinRoom,
  leaveRoom,
  getRoom,
  sendSignal,
  pollSignals,
  SIGNAL_TYPES,
} from '../../utils/multiplayer';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import Card, { CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../ui/Card';
import { PlusIcon, UsersIcon, CopyIcon, PlayIcon, BackIcon, CheckIcon } from '../ui/Icons';

export default function MultiplayerLobby({
  game,
  maxPlayers = 2,
  onStartGame,
  onBack,
}) {
  const [step, setStep] = useState('lobby');
  const [roomCode, setRoomCode] = useState('');
  const [peerId] = useState(() => generatePeerId());
  const [isHost, setIsHost] = useState(false);
  const [targetPlayers, setTargetPlayers] = useState(maxPlayers);
  const [connectedPeers, setConnectedPeers] = useState([]);
  const [readyPeers, setReadyPeers] = useState({});
  const [localReady, setLocalReady] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [copiedType, setCopiedType] = useState(null);

  // Map of remotePeerId -> { pc, channel, pendingCandidates }
  const peersRef = useRef({});
  const stopPollingRef = useRef(null);
  const roomCodeRef = useRef('');
  const startedRef = useRef(false);

  const cleanupConnection = useCallback((keepRoom = false) => {
    if (stopPollingRef.current) {
      stopPollingRef.current();
      stopPollingRef.current = null;
    }
    if (!keepRoom) {
      Object.values(peersRef.current).forEach(({ pc, channel }) => {
        try { channel?.close(); } catch {}
        try { pc?.close(); } catch {}
      });
      peersRef.current = {};
      if (roomCodeRef.current) {
        leaveRoom(roomCodeRef.current, peerId);
        roomCodeRef.current = '';
      }
    }
  }, [peerId]);

  useEffect(() => {
    return () => {
      if (!startedRef.current) {
        cleanupConnection(false);
      }
    };
  }, [cleanupConnection]);

  const broadcastFromHost = useCallback((type, payload, excludePeerId = null) => {
    Object.entries(peersRef.current).forEach(([pid, entry]) => {
      if (pid !== excludePeerId && entry.channel) {
        sendDataChannelMessage(entry.channel, type, payload);
      }
    });
  }, []);

  const createTransportAdapter = useCallback((hostRole, roster) => {
    const listeners = new Set();

    // Wire all existing channels to forward messages to listeners and relay if host
    Object.entries(peersRef.current).forEach(([pid, entry]) => {
      if (!entry.channel) return;
      entry.channel.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (hostRole) {
            broadcastFromHost(data.type, data.payload, pid);
          }
          listeners.forEach((fn) => fn(data));
        } catch (err) {
          console.error('Multiplayer message parse error:', err);
        }
      };
    });

    return {
      isHost: hostRole,
      peerId,
      roster,
      localPlayerIndex: Math.max(0, roster.indexOf(peerId)),
      send: (type, payload) => {
        if (hostRole) {
          broadcastFromHost(type, payload);
        } else {
          const first = Object.values(peersRef.current)[0];
          if (first?.channel) {
            sendDataChannelMessage(first.channel, type, payload);
          }
        }
      },
      subscribe: (fn) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      close: () => {
        Object.values(peersRef.current).forEach(({ pc, channel }) => {
          try { channel?.close(); } catch {}
          try { pc?.close(); } catch {}
        });
      },
    };
  }, [broadcastFromHost, peerId]);

  const launchGame = useCallback((hostRole, customRoster = null, fillWithAI = false, startPayload = null) => {
    if (startedRef.current) return;
    startedRef.current = true;
    const room = getRoom(roomCodeRef.current);
    const connectedIds = Object.keys(peersRef.current).filter(
      (pid) => peersRef.current[pid]?.channel?.readyState === 'open'
    );
    const roster = customRoster || (hostRole ? [peerId, ...connectedIds] : (room?.players || [peerId]));
    const firstChannel = Object.values(peersRef.current)[0]?.channel || null;
    const firstPc = Object.values(peersRef.current)[0]?.pc || null;
    const transport = createTransportAdapter(hostRole, roster);

    setStep('connected');
    onStartGame(roomCodeRef.current, hostRole, peerId, firstChannel, firstPc, {
      transport,
      roster,
      targetPlayers,
      fillWithAI,
      startPayload,
    });
  }, [createTransportAdapter, onStartGame, peerId, targetPlayers]);

  // Auto-start when all expected players are connected and ready
  useEffect(() => {
    if (!isHost || step !== 'waiting' || startedRef.current) return;
    const connectedIds = connectedPeers;
    if (connectedIds.length + 1 < targetPlayers) return;
    const allReady = localReady && connectedIds.every((pid) => readyPeers[pid]);
    if (allReady) {
      const roster = [peerId, ...connectedIds];
      broadcastFromHost(SIGNAL_TYPES.START_MATCH, { roster, targetPlayers });
      launchGame(true, roster, false);
    }
  }, [broadcastFromHost, connectedPeers, isHost, launchGame, localReady, peerId, readyPeers, step, targetPlayers]);

  const handleLeaveRoom = useCallback(() => {
    startedRef.current = false;
    cleanupConnection(false);
    setRoomCode('');
    setStep('lobby');
    setIsHost(false);
    setConnectedPeers([]);
    setReadyPeers({});
    setLocalReady(false);
    setJoinCode('');
    setJoinError('');
  }, [cleanupConnection]);

  const copyText = useCallback(async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  }, []);

  const handleReadyToggle = useCallback(() => {
    setLocalReady((prev) => {
      const next = !prev;
      if (isHost) {
        broadcastFromHost(SIGNAL_TYPES.READY, { peerId, ready: next });
      } else {
        const hostEntry = Object.values(peersRef.current)[0];
        if (hostEntry?.channel) {
          sendDataChannelMessage(hostEntry.channel, SIGNAL_TYPES.READY, { peerId, ready: next });
        }
      }
      return next;
    });
  }, [broadcastFromHost, isHost, peerId]);

  const attachChannel = useCallback((remotePeerId, channel, hostRole) => {
    if (!peersRef.current[remotePeerId]) {
      peersRef.current[remotePeerId] = { pc: null, channel: null, pendingCandidates: [] };
    }
    peersRef.current[remotePeerId].channel = channel;

    setupDataChannel(
      channel,
      (data) => {
        if (data.type === SIGNAL_TYPES.READY) {
          const rPeer = data.payload?.peerId || remotePeerId;
          const isRdy = data.payload?.ready ?? true;
          setReadyPeers((prev) => ({ ...prev, [rPeer]: isRdy }));
          if (hostRole) {
            broadcastFromHost(SIGNAL_TYPES.READY, { peerId: rPeer, ready: isRdy }, remotePeerId);
          }
        } else if (data.type === SIGNAL_TYPES.START_MATCH && !hostRole) {
          launchGame(false, data.payload?.roster, data.payload?.fillWithAI, data.payload);
        }
      },
      () => {
        setConnectedPeers((prev) => (prev.includes(remotePeerId) ? prev : [...prev, remotePeerId]));
        if (!hostRole && localReady) {
          sendDataChannelMessage(channel, SIGNAL_TYPES.READY, { peerId, ready: true });
        }
      },
      () => {
        setConnectedPeers((prev) => prev.filter((id) => id !== remotePeerId));
        setReadyPeers((prev) => {
          const next = { ...prev };
          delete next[remotePeerId];
          return next;
        });
      },
      (error) => console.error('Data channel error:', error)
    );
  }, [broadcastFromHost, launchGame, localReady, peerId]);

  const ensurePeerEntry = useCallback((code, remotePeerId, hostRole) => {
    if (peersRef.current[remotePeerId]?.pc) {
      return peersRef.current[remotePeerId];
    }

    const entry = { pc: null, channel: null, pendingCandidates: [] };
    peersRef.current[remotePeerId] = entry;

    const pc = createPeerConnection(
      (candidate) => {
        sendSignal(code, peerId, {
          type: SIGNAL_TYPES.ICE_CANDIDATE,
          payload: candidate.toJSON ? candidate.toJSON() : candidate,
          to: remotePeerId,
        });
      },
      () => {},
      (event) => {
        attachChannel(remotePeerId, event.channel, hostRole);
      }
    );

    entry.pc = pc;
    if (hostRole) {
      const ch = createDataChannel(pc, `game_${remotePeerId}`);
      attachChannel(remotePeerId, ch, true);
    }

    return entry;
  }, [attachChannel, peerId]);

  const startSignaling = useCallback((code, hostRole) => {
    if (stopPollingRef.current) stopPollingRef.current();

    stopPollingRef.current = pollSignals(code, peerId, async (signal) => {
      try {
        if (signal.type === SIGNAL_TYPES.JOIN && hostRole) {
          const entry = ensurePeerEntry(code, signal.from, true);
          const offer = await entry.pc.createOffer();
          await entry.pc.setLocalDescription(offer);
          sendSignal(code, peerId, {
            type: SIGNAL_TYPES.OFFER,
            payload: entry.pc.localDescription.toJSON(),
            to: signal.from,
          });
        } else if (signal.type === SIGNAL_TYPES.OFFER && !hostRole) {
          const entry = ensurePeerEntry(code, signal.from, false);
          await entry.pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          sendSignal(code, peerId, {
            type: SIGNAL_TYPES.ANSWER,
            payload: entry.pc.localDescription.toJSON(),
            to: signal.from,
          });
          while (entry.pendingCandidates.length) {
            await entry.pc.addIceCandidate(new RTCIceCandidate(entry.pendingCandidates.shift()));
          }
        } else if (signal.type === SIGNAL_TYPES.ANSWER && hostRole) {
          const entry = peersRef.current[signal.from];
          if (entry?.pc && !entry.pc.currentRemoteDescription) {
            await entry.pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
            while (entry.pendingCandidates.length) {
              await entry.pc.addIceCandidate(new RTCIceCandidate(entry.pendingCandidates.shift()));
            }
          }
        } else if (signal.type === SIGNAL_TYPES.ICE_CANDIDATE) {
          const entry = peersRef.current[signal.from];
          if (!entry?.pc) return;
          if (entry.pc.remoteDescription) {
            await entry.pc.addIceCandidate(new RTCIceCandidate(signal.payload));
          } else {
            entry.pendingCandidates.push(signal.payload);
          }
        }
      } catch (err) {
        console.error('WebRTC signaling error:', err);
      }
    });
  }, [ensurePeerEntry, peerId]);

  const handleCreateRoom = useCallback(() => {
    const code = generateRoomCode();
    createRoom(code, peerId, targetPlayers);
    roomCodeRef.current = code;
    setRoomCode(code);
    setIsHost(true);
    setStep('waiting');
    startSignaling(code, true);
  }, [peerId, startSignaling, targetPlayers]);

  const handleJoinRoom = useCallback(async (code) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
      setJoinError('Room code must be 6 characters (A-Z, 0-9)');
      return;
    }

    setIsJoining(true);
    setJoinError('');

    await new Promise((resolve) => setTimeout(resolve, 250));

    const result = joinRoom(cleanCode, peerId);
    if (result.success) {
      roomCodeRef.current = cleanCode;
      setRoomCode(cleanCode);
      setIsHost(false);
      setTargetPlayers(result.room.maxPlayers || targetPlayers);
      setStep('waiting');
      startSignaling(cleanCode, false);
      sendSignal(cleanCode, peerId, {
        type: SIGNAL_TYPES.JOIN,
        payload: { peerId },
        to: 'all',
      });
    } else {
      setJoinError(result.error || 'Failed to join room');
    }
    setIsJoining(false);
  }, [peerId, startSignaling, targetPlayers]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && step === 'lobby' && !roomCodeRef.current) {
      setJoinCode(roomParam.toUpperCase());
      handleJoinRoom(roomParam);
    }
  }, [handleJoinRoom, step]);

  const gameLabel = game === 'tictactoe' ? 'Tic Tac Toe' : game === 'chess' ? 'Chess' : `Ludo (${targetPlayers}P)`;

  if (step === 'lobby') {
    return (
      <Card className="max-w-md w-full mx-auto" hover>
        <CardHeader>
          <CardTitle>Multiplayer {gameLabel}</CardTitle>
          <CardDescription>
            Open up to {targetPlayers} browser tabs and connect via room code or link
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Button
              variant="primary"
              className="w-full"
              size="lg"
              onClick={handleCreateRoom}
              leftIcon={<PlusIcon />}
            >
              Create {targetPlayers}-Player Room
            </Button>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-slate-900 text-slate-400">Or</span>
              </div>
            </div>
            <Button
              variant="secondary"
              className="w-full"
              size="lg"
              onClick={() => setStep('join')}
              leftIcon={<UsersIcon />}
            >
              Join Room
            </Button>
          </div>
        </CardContent>
        <CardFooter>
          <Button variant="ghost" className="w-full" onClick={onBack} leftIcon={<BackIcon />} type="button">
            Back to Menu
          </Button>
        </CardFooter>
      </Card>
    );
  }

  if (step === 'join') {
    return (
      <Card className="max-w-md w-full mx-auto">
        <CardHeader>
          <CardTitle>Join Room</CardTitle>
          <CardDescription>Enter the 6-character room code from the host</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <label htmlFor="join-code" className="sr-only">Room Code</label>
            <input
              id="join-code"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ABC123"
              maxLength={6}
              className="input text-center text-xl font-mono tracking-widest uppercase"
              autoFocus
              disabled={isJoining}
            />
            {joinError && (
              <p className="text-rose-400 text-sm text-center" role="alert">{joinError}</p>
            )}
            <Button
              variant="primary"
              className="w-full"
              size="lg"
              onClick={() => handleJoinRoom(joinCode)}
              disabled={joinCode.length !== 6 || isJoining}
            >
              {isJoining ? 'Joining...' : 'Join Room'}
            </Button>
          </div>
        </CardContent>
        <CardFooter>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => { setStep('lobby'); setJoinCode(''); setJoinError(''); }}
            leftIcon={<BackIcon />}
            type="button"
          >
            Back
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const roomUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}&game=${game}&players=${targetPlayers}`;
  const connectedCount = connectedPeers.length + 1;
  const hasAnyConnected = connectedPeers.length > 0;

  return (
    <Card className="max-w-md w-full mx-auto">
      <CardHeader>
        <CardTitle>{isHost ? 'Waiting for Players' : 'Room Connected'}</CardTitle>
        <CardDescription>
          {connectedCount}/{targetPlayers} players connected — click Ready to begin!
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-5">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Badge variant="primary" size="lg">Room Code</Badge>
              <Badge variant={hasAnyConnected ? 'success' : 'warning'} size="sm" dot dotColor={hasAnyConnected ? 'success' : 'warning'}>
                {connectedCount}/{targetPlayers} Connected
              </Badge>
            </div>
            <div className="flex items-center justify-center gap-3">
              <span className="text-3xl sm:text-4xl font-mono font-bold tracking-widest text-cyan-300 bg-white/5 border border-white/10 px-6 py-3 rounded-xl">
                {roomCode}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => copyText(roomCode, 'code')}
                leftIcon={copiedType === 'code' ? <CheckIcon /> : <CopyIcon />}
                aria-label="Copy room code"
                type="button"
              />
            </div>
          </div>

          <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
            <p className="text-sm text-slate-400 mb-2">Share link in other browser tabs:</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={roomUrl}
                readOnly
                className="input flex-1 text-sm truncate"
                aria-label="Shareable room link"
              />
              <Button variant="secondary" size="sm" onClick={() => copyText(roomUrl, 'link')} type="button">
                {copiedType === 'link' ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </div>

          {/* Player slots */}
          <div className="space-y-2">
            {Array.from({ length: targetPlayers }).map((_, idx) => {
              const isLocalSlot = (isHost && idx === 0) || (!isHost && idx === 1);
              const remotePid = idx > 0 ? connectedPeers[idx - 1] : null;
              const slotConnected = idx === 0 || (isHost ? Boolean(remotePid) : hasAnyConnected);
              const slotReady = idx === 0
                ? (isHost ? localReady : true)
                : isHost
                  ? Boolean(remotePid && readyPeers[remotePid])
                  : (isLocalSlot ? localReady : true);

              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm ${
                    slotReady
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                      : slotConnected
                        ? 'bg-cyan-500/10 border-cyan-400/25 text-cyan-100'
                        : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  <span className="font-medium">
                    Player {idx + 1} {isLocalSlot ? '(You)' : idx === 0 ? '(Host)' : ''}
                  </span>
                  <span className="text-xs font-mono">
                    {slotReady ? 'Ready ✓' : slotConnected ? 'Connected' : 'Waiting...'}
                  </span>
                </div>
              );
            })}
          </div>

          {hasAnyConnected && step === 'waiting' && (
            <Button
              variant={localReady ? 'success' : 'primary'}
              className="w-full"
              size="lg"
              onClick={handleReadyToggle}
            >
              {localReady ? 'Ready ✓ (Waiting on others)' : "I'm Ready"}
            </Button>
          )}

          {isHost && hasAnyConnected && connectedCount < targetPlayers && game === 'ludo' && (
            <Button
              variant="secondary"
              className="w-full"
              size="md"
              onClick={() => {
                const roster = [peerId, ...connectedPeers];
                broadcastFromHost(SIGNAL_TYPES.START_MATCH, { roster, targetPlayers, fillWithAI: true });
                launchGame(true, roster, true);
              }}
              leftIcon={<PlayIcon />}
            >
              Start Now ({connectedCount} Humans + {targetPlayers - connectedCount} AI)
            </Button>
          )}
        </div>
      </CardContent>
      <CardFooter>
        <Button variant="ghost" className="w-full" onClick={handleLeaveRoom} leftIcon={<BackIcon />} type="button">
          Leave Room
        </Button>
      </CardFooter>
    </Card>
  );
}
