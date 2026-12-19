import Badge from './Badge';

export function ScoreDisplay({
  scores,
  game,
  labels = null,
  showTotal = true,
  compact = false,
  light = false,
}) {
  if (!scores) return null;

  const defaultLabels = game === 'tictactoe'
    ? { player1: 'Player 1 (X)', player2: 'Player 2 (O)', draws: 'Draws', ai: 'AI Wins' }
    : game === 'chess'
      ? { white: 'White', black: 'Black', draws: 'Draws' }
      : { wins: 'Wins', losses: 'Losses', matches: 'Matches' };

  const displayLabels = labels || defaultLabels;

  if (compact) {
    return (
      <div className="flex items-center gap-3 flex-wrap">
        {Object.entries(scores).map(([key, value]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className={`${light ? 'text-slate-600' : 'text-slate-400'} text-sm font-medium`}>{displayLabels[key] || key}</span>
            <Badge variant="primary" size="sm">{value}</Badge>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {Object.entries(scores).map(([key, value]) => (
        <div
          key={key}
          className={`text-center p-4 rounded-xl border ${
            light ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'
          }`}
        >
          <p className={`text-xs font-medium uppercase tracking-wide mb-1 ${light ? 'text-slate-500' : 'text-slate-400'}`}>
            {displayLabels[key] || key}
          </p>
          <p className={`text-2xl font-bold ${light ? 'text-slate-900' : 'text-white'}`}>{value}</p>
        </div>
      ))}
      {showTotal && (
        <div
          className={`p-4 rounded-xl border text-center ${
            light ? 'bg-sky-50 border-sky-200' : 'bg-cyan-500/10 border-cyan-400/20'
          }`}
        >
          <p className={`text-xs font-medium uppercase tracking-wide mb-1 ${light ? 'text-sky-700' : 'text-cyan-300'}`}>
            Total Games
          </p>
          <p className={`text-2xl font-bold ${light ? 'text-slate-900' : 'text-white'}`}>
            {Object.values(scores).reduce((a, b) => a + b, 0)}
          </p>
        </div>
      )}
    </div>
  );
}

export function MatchResult({ result, game, mode = 'local', isHost = true, onRematch, onNewGame }) {
  const getResultContent = () => {
    const isAI = mode === 'ai';

    switch (game) {
      case 'tictactoe':
        if (result === 'draw') {
          return {
            icon: '🤝',
            title: "It's a Draw!",
            description: 'Well played! No winner this time.',
          };
        }
        if (result === 'ai') {
          return {
            icon: '🤖',
            title: 'Game Over — AI Wins!',
            description: 'Better luck next round!',
          };
        }
        return {
          icon: result === 'player1' ? '🏆' : '⭕',
          title: isAI ? 'You Win!' : `${result === 'player1' ? 'Player 1 (X)' : 'Player 2 (O)'} Wins!`,
          description: isAI ? 'Victory! Cue the cheers!' : 'Congratulations on your victory!',
        };
      case 'chess':
        if (result === 'draw' || result === 'stalemate' || result === 'repetition' || result === 'insufficient_material' || result === 'fifty_move_rule') {
          return {
            icon: '🤝',
            title: 'Draw Game',
            description: result === 'stalemate' ? 'Stalemate!' : 'Game ended in a draw.',
          };
        }
        if (isAI) {
          const humanColor = isHost ? 'white' : 'black';
          if (result === humanColor) {
            return {
              icon: '🏆',
              title: 'Checkmate — You Win!',
              description: 'Brilliant endgame! Cue the cheers!',
            };
          }
          return {
            icon: '💀',
            title: 'Game Over — AI Wins!',
            description: 'Checkmate! Ready for a rematch?',
          };
        }
        return {
          icon: result === 'white' ? '♔' : '♚',
          title: `${result === 'white' ? 'White' : 'Black'} Wins!`,
          description: 'Checkmate!',
        };
      default:
        return { icon: '🏆', title: 'Game Over', description: '' };
    }
  };

  const { icon, title, description } = getResultContent();

  return (
    <div className="w-full text-center py-6 px-4 bg-white/5 border border-white/15 rounded-2xl backdrop-blur-lg animate-fade-in">
      <div className="text-5xl mb-3 animate-bounce">{icon}</div>
      <h3 className="text-2xl font-bold text-white mb-1.5">{title}</h3>
      {description && <p className="text-slate-300 text-sm mb-5">{description}</p>}
      <div className="flex items-center justify-center gap-3 flex-wrap">
        {onRematch && (
          <button
            type="button"
            onClick={onRematch}
            className="btn-primary"
          >
            Play Again
          </button>
        )}
        {onNewGame && (
          <button
            type="button"
            onClick={onNewGame}
            className="btn-secondary"
          >
            New Match
          </button>
        )}
      </div>
    </div>
  );
}

export function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
}

export function GameHistory({ history, game, onReplay, emptyMessage = 'No games played yet', light = false }) {
  const gameHistory = (history || []).filter((h) => h.game === game);

  if (gameHistory.length === 0) {
    return (
      <div className="text-center py-10">
        <div className="text-3xl mb-2">📜</div>
        <p className={`${light ? 'text-slate-500' : 'text-slate-400'} text-sm`}>
          {!history || history.length === 0
            ? emptyMessage
            : `No ${game === 'tictactoe' ? 'Tic Tac Toe' : game === 'chess' ? 'Chess' : 'Ludo'} games played yet`}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
      {gameHistory.map((match, index) => (
        <div
          key={match.id}
          className={
            light
              ? 'flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer gap-2'
              : 'game-history-item'
          }
          onClick={() => onReplay?.(match)}
        >
          <div className="game-history-item-content">
            <span className="text-slate-500 text-xs font-mono whitespace-nowrap">#{index + 1}</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                match.result === 'draw' || match.result === 'stalemate' ? 'bg-amber-400' :
                match.result === 'player1' || match.result === 'white' ? 'bg-cyan-400' : 'bg-emerald-400'
              }`} />
              <span className={`text-sm font-medium truncate ${light ? 'text-slate-800' : 'text-slate-200'}`}>
                {match.result === 'draw' ? 'Draw' :
                 match.result === 'player1' ? 'Player 1 Won' :
                 match.result === 'player2' ? 'Player 2 Won' :
                 match.result === 'white' ? 'White Won' :
                 match.result === 'black' ? 'Black Won' :
                 match.result === 'ai' ? 'AI Won' : match.result}
              </span>
            </div>
          </div>
          <div className="game-history-item-meta">
            <span className="whitespace-nowrap">{match.moves} moves</span>
            <span className="whitespace-nowrap">{formatDuration(match.duration)}</span>
            {match.mode === 'ai' && match.difficulty && (
              <Badge variant="outline" size="sm" className="whitespace-nowrap">{match.difficulty}</Badge>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
