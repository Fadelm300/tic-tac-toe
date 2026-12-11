class NeonXO {
  constructor() {
    this.wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    this.board = Array(9).fill(''); this.playerPieces = []; this.computerPieces = [];
    this.gameOver = false; this.turn = 'player'; this.round = 1; this.soundOn = true; this.audioContext = null;
    this.computerTimer = null;
    this.boardElement = document.querySelector('#board'); this.messageElement = document.querySelector('#message');
    document.querySelector('#resetButton').addEventListener('click', () => this.resetGame());
    document.querySelector('#soundButton').addEventListener('click', () => this.toggleSound());
  }
  render(fresh = -1, removed = -1) {
    this.boardElement.innerHTML = '';
    this.board.forEach((symbol, index) => {
      const cell = document.createElement('button');
      cell.className = `cell ${symbol ? symbol.toLowerCase() : ''} ${index === fresh ? 'fresh' : ''} ${index === removed ? 'vanishing' : ''}`;
      cell.dataset.index = String(index + 1).padStart(2, '0'); cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', symbol ? `Cell ${index + 1}, ${symbol}` : `Empty cell ${index + 1}`); cell.textContent = symbol;
      if (!symbol && !this.gameOver && this.turn === 'player') cell.addEventListener('click', () => this.playerMove(index)); else cell.classList.toggle('taken', Boolean(symbol));
      this.boardElement.appendChild(cell);
    }); this.updateQueues();
  }
  updateQueues() {
    const update = (id, countId, pieces) => { document.querySelector(`#${countId}`).textContent = `${pieces.length} / 3`; document.querySelector(`#${id}`).innerHTML = pieces.map(() => '<i class="queue-piece"></i>').join(''); document.querySelector(`#${id.replace('Queue', 'Meter')}`).style.width = `${(pieces.length / 3) * 100}%`; };
    update('playerQueue', 'playerCount', this.playerPieces); update('computerQueue', 'computerCount', this.computerPieces); document.querySelector('#roundLabel').textContent = `ROUND ${String(this.round).padStart(2, '0')}`;
  }
  place(side, index) {
    const pieces = side === 'player' ? this.playerPieces : this.computerPieces;
    this.board[index] = side === 'player' ? 'X' : 'O';
    pieces.push(index);
  }
  expireOldest(pieces) {
    if (pieces.length < 3) return -1;
    const oldest = pieces.shift();
    this.board[oldest] = '';
    return oldest;
  }
  hasWon(pieces) { return this.wins.some(line => line.every(index => pieces.includes(index))); }
  emptyCells() { return this.board.map((value, index) => value ? -1 : index).filter(index => index !== -1); }
  playerMove(index) {
    if (this.gameOver || this.turn !== 'player' || this.board[index]) return;
    this.place('player', index);
    this.beep('x');
    if (this.hasWon(this.playerPieces)) return this.finish('YOU WON // THE MACHINE GLITCHED', 'x');
    this.turn = 'computer';
    const removed = this.expireOldest(this.computerPieces);
    this.messageElement.textContent = 'The machine is calculating…';
    this.render(index, removed);
    this.computerTimer = window.setTimeout(() => this.computerTurn(), 560);
  }
  chooseMove() {
    const order = [4, 0, 2, 6, 8, 1, 3, 5, 7];
    const search = (current, opponent, depth, alpha, beta) => {
      if (depth === 0) return 0;
      let best = -Infinity;
      for (const cell of order) {
        if (current.includes(cell) || opponent.includes(cell)) continue;
        const placed = [...current, cell];
        if (this.hasWon(placed)) return 100 + depth;
        const score = -search(opponent.slice(-2), placed, depth - 1, -beta, -alpha);
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
        if (alpha >= beta) break;
      }
      return best;
    };
    let bestMove;
    let bestScore = -Infinity;
    for (const cell of order) {
      if (this.board[cell]) continue;
      const placed = [...this.computerPieces, cell];
      if (this.hasWon(placed)) return cell;
      const score = -search(this.playerPieces.slice(-2), placed, 6, -Infinity, -bestScore);
      if (score > bestScore) {
        bestScore = score;
        bestMove = cell;
      }
    }
    return bestMove;
  }
  computerTurn() {
    this.computerTimer = null;
    if (this.gameOver || this.turn !== 'computer') return;
    const index = this.chooseMove();
    this.place('computer', index);
    this.beep('o');
    if (this.hasWon(this.computerPieces)) return this.finish('SYSTEM WINS // NICE TRY, HUMAN', 'o');
    this.turn = 'player';
    this.round++;
    const removed = this.expireOldest(this.playerPieces);
    this.messageElement.textContent = removed >= 0 ? 'Your oldest X vanished. Choose an empty square.' : 'Your move. Make it count.';
    this.render(index, removed);
  }
  finish(message, tone) {
    this.gameOver = true;
    this.messageElement.textContent = message;
    this.messageElement.parentElement.classList.toggle('machine-win', tone === 'o');
    this.render();
    this.beep(tone, true);
  }
  resetGame() {
    window.clearTimeout(this.computerTimer);
    this.computerTimer = null;
    this.board = Array(9).fill('');
    this.playerPieces = [];
    this.computerPieces = [];
    this.gameOver = false;
    this.turn = 'player';
    this.round = 1;
    this.messageElement.parentElement.classList.remove('machine-win');
    this.messageElement.textContent = 'Your move. Make it count.';
    this.render();
    this.beep('reset');
  }
  toggleSound() { this.soundOn = !this.soundOn; const button = document.querySelector('#soundButton'); button.setAttribute('aria-pressed', String(this.soundOn)); button.innerHTML = `<span id="soundIcon">${this.soundOn ? '◉' : '○'}</span> AUDIO ${this.soundOn ? 'ON' : 'OFF'}`; if (this.soundOn) this.beep('reset'); }
  beep(type, victory = false) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!this.soundOn || !AudioContext) return;
    this.audioContext ??= new AudioContext();
    if (this.audioContext.state === 'suspended') this.audioContext.resume().catch(() => {});
    const oscillator = this.audioContext.createOscillator(); const gain = this.audioContext.createGain();
    const frequencies = type === 'x' ? [440, 660] : type === 'o' ? [220, 330] : victory ? [440, 660, 880] : [330]; const now = this.audioContext.currentTime; oscillator.type = type === 'o' ? 'sawtooth' : 'triangle'; oscillator.frequency.setValueAtTime(frequencies[0], now); frequencies.slice(1).forEach((frequency, i) => oscillator.frequency.setValueAtTime(frequency, now + (i + 1) * .07));
    gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(.055, now + .015); gain.gain.exponentialRampToValueAtTime(.0001, now + (victory ? .6 : .18)); oscillator.connect(gain).connect(this.audioContext.destination); oscillator.start(now); oscillator.stop(now + (victory ? .65 : .2));
  }
}
const game = new NeonXO(); game.render();
