/**
 * Multiplayer Utilities
 * WebRTC + localStorage/storage-event signaling supporting 2 to 6 players in a room.
 */

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generatePeerId() {
  return 'peer_' + Math.random().toString(36).slice(2, 11) + '_' + Date.now().toString(36);
}

export const SIGNAL_TYPES = {
  OFFER: 'offer',
  ANSWER: 'answer',
  ICE_CANDIDATE: 'ice-candidate',
  JOIN: 'join',
  LEAVE: 'leave',
  GAME_STATE: 'game-state',
  MOVE: 'move',
  CHAT: 'chat',
  READY: 'ready',
  REMATCH: 'rematch',
  START_MATCH: 'start-match',
};

export const STUN_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function createPeerConnection(onIceCandidate, onTrack, onDataChannel) {
  const pc = new RTCPeerConnection(STUN_SERVERS);

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      onIceCandidate(event.candidate);
    }
  };

  pc.ontrack = onTrack;
  pc.ondatachannel = onDataChannel;

  return pc;
}

export function createDataChannel(peerConnection, label = 'game') {
  return peerConnection.createDataChannel(label, { ordered: true });
}

export function setupDataChannel(channel, onMessage, onOpen, onClose, onError) {
  channel.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (error) {
      console.error('Error parsing multiplayer message:', error);
    }
  };

  channel.onopen = onOpen;
  channel.onclose = onClose;
  channel.onerror = onError;

  return channel;
}

export function sendDataChannelMessage(channel, type, payload) {
  if (channel && channel.readyState === 'open') {
    channel.send(JSON.stringify({ type, payload, timestamp: Date.now() }));
    return true;
  }
  return false;
}

const SIGNALING_KEY = 'brainstroms-signaling';
const SIGNALING_TTL = 90000;

export function sendSignal(roomCode, fromPeerId, signal) {
  if (!roomCode) return false;
  try {
    const signals = getSignals(roomCode);
    const entry = {
      id: `${fromPeerId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      from: fromPeerId,
      to: signal.to || 'all',
      type: signal.type,
      payload: signal.payload,
      timestamp: Date.now(),
    };
    signals.push(entry);

    const now = Date.now();
    const validSignals = signals.filter((s) => now - s.timestamp < SIGNALING_TTL);
    localStorage.setItem(`${SIGNALING_KEY}_${roomCode}`, JSON.stringify(validSignals));
    return true;
  } catch (error) {
    console.error('Error sending signal:', error);
    return false;
  }
}

export function getSignals(roomCode) {
  if (!roomCode) return [];
  try {
    const data = localStorage.getItem(`${SIGNALING_KEY}_${roomCode}`);
    if (!data) return [];

    const signals = JSON.parse(data);
    const now = Date.now();
    return signals.filter((s) => now - s.timestamp < SIGNALING_TTL);
  } catch (error) {
    console.error('Error getting signals:', error);
    return [];
  }
}

export function clearSignals(roomCode) {
  if (!roomCode) return;
  localStorage.removeItem(`${SIGNALING_KEY}_${roomCode}`);
}

export function pollSignals(roomCode, peerId, onSignal, interval = 400) {
  const seenIds = new Set();

  const poll = () => {
    const signals = getSignals(roomCode);
    for (const signal of signals) {
      const uid = signal.id || `${signal.from}_${signal.type}_${signal.timestamp}`;
      if (seenIds.has(uid)) continue;
      seenIds.add(uid);

      if (signal.from !== peerId && (signal.to === 'all' || signal.to === peerId)) {
        onSignal(signal);
      }
    }
  };

  const handleStorage = (e) => {
    if (e.key === `${SIGNALING_KEY}_${roomCode}`) {
      poll();
    }
  };

  window.addEventListener('storage', handleStorage);
  const timer = setInterval(poll, interval);
  poll();

  return () => {
    clearInterval(timer);
    window.removeEventListener('storage', handleStorage);
  };
}

/**
 * Create a room with explicit roomCode, hostPeerId, and maxPlayers (2..6)
 */
export function createRoom(roomCodeOrPeerId, maybeHostPeerId, maxPlayers = 2) {
  let roomCode;
  let hostPeerId;
  if (maybeHostPeerId) {
    roomCode = roomCodeOrPeerId;
    hostPeerId = maybeHostPeerId;
  } else if (/^[A-Z0-9]{6}$/.test(String(roomCodeOrPeerId || ''))) {
    roomCode = roomCodeOrPeerId;
    hostPeerId = 'host';
  } else {
    roomCode = generateRoomCode();
    hostPeerId = roomCodeOrPeerId || 'host';
  }

  const room = {
    code: roomCode,
    host: hostPeerId,
    players: [hostPeerId],
    maxPlayers: Math.max(2, Math.min(6, Number(maxPlayers) || 2)),
    createdAt: Date.now(),
    status: 'waiting',
  };

  try {
    clearSignals(roomCode);
    localStorage.setItem(`brainstroms-room_${roomCode}`, JSON.stringify(room));
  } catch (error) {
    console.error('Error creating room:', error);
  }

  return roomCode;
}

export function joinRoom(roomCode, peerId) {
  try {
    const roomData = localStorage.getItem(`brainstroms-room_${roomCode}`);
    if (!roomData) return { success: false, error: 'Room not found. Check the 6-character code.' };

    const room = JSON.parse(roomData);
    const maxP = room.maxPlayers || 2;

    if (room.players.includes(peerId)) {
      return { success: true, room };
    }

    if (room.players.length >= maxP) {
      return { success: false, error: `Room is full (${maxP}/${maxP} players).` };
    }

    room.players.push(peerId);
    if (room.players.length >= maxP) {
      room.status = 'playing';
    }
    localStorage.setItem(`brainstroms-room_${roomCode}`, JSON.stringify(room));

    return { success: true, room };
  } catch (error) {
    console.error('Error joining room:', error);
    return { success: false, error: 'Failed to join room' };
  }
}

export function leaveRoom(roomCode, peerId) {
  if (!roomCode) return;
  try {
    const roomData = localStorage.getItem(`brainstroms-room_${roomCode}`);
    if (!roomData) return;

    const room = JSON.parse(roomData);
    room.players = room.players.filter((p) => p !== peerId);

    if (room.players.length === 0) {
      localStorage.removeItem(`brainstroms-room_${roomCode}`);
      clearSignals(roomCode);
    } else {
      localStorage.setItem(`brainstroms-room_${roomCode}`, JSON.stringify(room));
    }
  } catch (error) {
    console.error('Error leaving room:', error);
  }
}

export function getRoom(roomCode) {
  if (!roomCode) return null;
  try {
    const roomData = localStorage.getItem(`brainstroms-room_${roomCode}`);
    return roomData ? JSON.parse(roomData) : null;
  } catch (error) {
    console.error('Error getting room:', error);
    return null;
  }
}

export function cleanupMultiplayer(roomCode, peerId) {
  leaveRoom(roomCode, peerId);
  clearSignals(roomCode);
}
