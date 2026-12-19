import { useState, useCallback } from 'react';

/**
 * Custom hook for managing state with sessionStorage persistence.
 * Uses functional updates so rapid consecutive mutations never drop state.
 */
export function useSessionStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = sessionStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.warn(`Error reading sessionStorage key "${key}":`, error);
      return initialValue;
    }
  });

  const setValue = useCallback((value) => {
    setStoredValue((prev) => {
      try {
        const valueToStore = value instanceof Function ? value(prev) : value;
        sessionStorage.setItem(key, JSON.stringify(valueToStore));
        return valueToStore;
      } catch (error) {
        console.warn(`Error setting sessionStorage key "${key}":`, error);
        return prev;
      }
    });
  }, [key]);

  const removeValue = useCallback(() => {
    try {
      sessionStorage.removeItem(key);
      setStoredValue(initialValue);
    } catch (error) {
      console.warn(`Error removing sessionStorage key "${key}":`, error);
    }
  }, [key, initialValue]);

  return [storedValue, setValue, removeValue];
}

/**
 * Hook for managing game session state (scores, history, current game)
 */
export function useGameSession() {
  const [session, setSession] = useSessionStorage('brainstroms-session', {
    currentGame: null, // 'tictactoe' | 'chess' | null
    gameMode: null,    // 'ai' | 'local' | 'multiplayer' | null
    difficulty: 'medium', // 'easy' | 'medium' | 'hard'
    scores: {
      tictactoe: { player1: 0, player2: 0, draws: 0, ai: 0 },
      chess: { white: 0, black: 0, draws: 0 },
      ludo: { wins: 0, losses: 0, matches: 0 },
    },
    history: [],
    currentMatch: null,
    multiplayer: {
      roomCode: null,
      isHost: false,
      connected: false,
      peerId: null,
    },
  });

  const updateScores = useCallback((game, updates) => {
    setSession((prev) => {
      const currentScores = prev.scores[game] || {};
      const nextUpdates = typeof updates === 'function' ? updates(currentScores) : updates;
      return {
        ...prev,
        scores: {
          ...prev.scores,
          [game]: { ...currentScores, ...nextUpdates },
        },
      };
    });
  }, [setSession]);

  const addToHistory = useCallback((gameRecord) => {
    setSession((prev) => ({
      ...prev,
      history: [gameRecord, ...prev.history].slice(0, 50),
    }));
  }, [setSession]);

  const setCurrentGame = useCallback((game, mode, difficulty = 'medium') => {
    setSession((prev) => ({
      ...prev,
      currentGame: game,
      gameMode: mode,
      difficulty,
      currentMatch: {
        game,
        mode,
        difficulty,
        startTime: Date.now(),
        moves: [],
        status: 'playing',
      },
    }));
  }, [setSession]);

  const clearCurrentGame = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      currentGame: null,
      gameMode: null,
      currentMatch: null,
    }));
  }, [setSession]);

  const recordMove = useCallback((moveData) => {
    setSession((prev) => {
      if (!prev.currentMatch) return prev;
      return {
        ...prev,
        currentMatch: {
          ...prev.currentMatch,
          moves: [...prev.currentMatch.moves, { ...moveData, timestamp: Date.now() }],
        },
      };
    });
  }, [setSession]);

  const finishMatch = useCallback((result) => {
    setSession((prev) => {
      if (!prev.currentMatch) return prev;

      const match = prev.currentMatch;
      const gameRecord = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        game: match.game,
        mode: match.mode,
        difficulty: match.difficulty,
        result,
        duration: Date.now() - match.startTime,
        moves: match.moves.length,
        timestamp: Date.now(),
      };

      return {
        ...prev,
        currentMatch: { ...match, status: 'finished' },
        history: [gameRecord, ...prev.history].slice(0, 50),
      };
    });
  }, [setSession]);

  const setMultiplayerRoom = useCallback((roomCode, isHost, peerId = null) => {
    setSession((prev) => ({
      ...prev,
      multiplayer: {
        ...prev.multiplayer,
        roomCode,
        isHost,
        connected: !!roomCode,
        peerId,
      },
    }));
  }, [setSession]);

  const clearMultiplayer = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      multiplayer: {
        roomCode: null,
        isHost: false,
        connected: false,
        peerId: null,
      },
    }));
  }, [setSession]);

  const resetScores = useCallback((game) => {
    setSession((prev) => ({
      ...prev,
      scores: {
        ...prev.scores,
        [game]: game === 'tictactoe'
          ? { player1: 0, player2: 0, draws: 0, ai: 0 }
          : game === 'chess'
            ? { white: 0, black: 0, draws: 0 }
            : { wins: 0, losses: 0, matches: 0 },
      },
    }));
  }, [setSession]);

  const clearHistory = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      history: [],
    }));
  }, [setSession]);

  return {
    session,
    setSession,
    updateScores,
    addToHistory,
    setCurrentGame,
    clearCurrentGame,
    recordMove,
    finishMatch,
    setMultiplayerRoom,
    clearMultiplayer,
    resetScores,
    clearHistory,
  };
}
