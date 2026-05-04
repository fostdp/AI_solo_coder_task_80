const GAME_DURATION = 30;
const INITIAL_SPEED = 1000;
const MIN_SPEED = 300;
const SPEED_INCREASE = 50;
const HOLE_COUNT = 9;
const BOMB_CHANCE = 0.2;
const SCORE_MOLE = 10;
const SCORE_MISS = -5;
const SCORE_BOMB = -3;
const TOUCH_COOLDOWN = 50;

let gameMode = 'single';
let globalTimerInterval = null;
let timeLeft = GAME_DURATION;
let isGameEnded = false;
let lastTouchTime = 0;

class GameBoard {
  constructor(containerId, playerId = 1, isMultiplayer = false) {
    this.container = document.getElementById(containerId);
    this.playerId = playerId;
    this.isMultiplayer = isMultiplayer;
    this.score = 0;
    this.currentSpeed = INITIAL_SPEED;
    this.gameInterval = null;
    this.moleTimeout = null;
    this.isRunning = false;
    this.activeEntity = { index: null, type: null };
    this.holes = [];
    this.moles = [];
    this.bombs = [];
    
    this.scoreElement = null;
    this.initScoreElement();
    this.createBoard();
    this.bindEvents();
  }

  initScoreElement() {
    if (this.isMultiplayer) {
      this.scoreElement = document.getElementById(`multiScore${this.playerId}`);
    } else {
      this.scoreElement = document.getElementById('score1');
    }
  }

  createBoard() {
    this.container.innerHTML = '';
    
    for (let i = 0; i < HOLE_COUNT; i++) {
      const hole = document.createElement('div');
      hole.className = 'hole';
      hole.dataset.hole = i;
      hole.dataset.player = this.playerId;

      const mole = document.createElement('div');
      mole.className = 'mole';
      mole.dataset.mole = i;
      mole.dataset.player = this.playerId;

      const bomb = document.createElement('div');
      bomb.className = 'bomb';
      bomb.dataset.bomb = i;
      bomb.dataset.player = this.playerId;

      hole.appendChild(mole);
      hole.appendChild(bomb);
      this.container.appendChild(hole);

      this.holes.push(hole);
      this.moles.push(mole);
      this.bombs.push(bomb);
    }
  }

  bindEvents() {
    this.holes.forEach((hole, index) => {
      hole.addEventListener('click', (e) => this.handleClick(e, index));
      
      hole.addEventListener('touchstart', (e) => {
        const now = Date.now();
        if (now - lastTouchTime < TOUCH_COOLDOWN) {
          return;
        }
        lastTouchTime = now;
        e.preventDefault();
        const touch = e.touches[0];
        this.handleClick({
          target: e.target,
          clientX: touch.clientX,
          clientY: touch.clientY,
          stopPropagation: () => e.stopPropagation()
        }, index);
      }, { passive: false });
    });
  }

  handleClick(e, holeIndex) {
    if (isGameEnded || !this.isRunning) return;

    const { index, type } = this.activeEntity;
    if (index !== holeIndex || !type) return;

    const entity = type === 'mole' ? this.moles[holeIndex] : this.bombs[holeIndex];
    if (!entity.classList.contains('active')) return;

    if (e.stopPropagation) {
      e.stopPropagation();
    }

    entity.classList.add('hit');

    let scoreChange = 0;
    let effectElement = null;

    if (type === 'mole') {
      scoreChange = SCORE_MOLE;
      effectElement = document.getElementById('hitEffect');
      showEffect(effectElement, `+${SCORE_MOLE}`, e.clientX, e.clientY);
    } else {
      scoreChange = SCORE_BOMB;
      effectElement = document.getElementById('bombEffect');
      showEffect(effectElement, `${SCORE_BOMB}`, e.clientX, e.clientY);
    }

    this.score = Math.max(0, this.score + scoreChange);
    this.updateScore();

    if (this.moleTimeout) {
      clearTimeout(this.moleTimeout);
      this.moleTimeout = null;
    }

    setTimeout(() => {
      this.hideEntity(holeIndex, type);
    }, 100);
  }

  updateScore() {
    if (this.scoreElement) {
      this.scoreElement.textContent = this.score;
    }
  }

  getAvailableHole() {
    const available = [];
    for (let i = 0; i < HOLE_COUNT; i++) {
      const moleActive = this.moles[i].classList.contains('active');
      const moleDown = this.moles[i].classList.contains('pop-down');
      const bombActive = this.bombs[i].classList.contains('active');
      const bombDown = this.bombs[i].classList.contains('pop-down');
      
      if (!moleActive && !moleDown && !bombActive && !bombDown) {
        if (this.activeEntity.index !== i) {
          available.push(i);
        }
      }
    }
    return available.length > 0 ? available[Math.floor(Math.random() * available.length)] : null;
  }

  showEntity(index, type) {
    if (isGameEnded || !this.isRunning) return;

    if (this.activeEntity.index !== null) {
      this.hideEntity(this.activeEntity.index, this.activeEntity.type);
    }

    const entity = type === 'mole' ? this.moles[index] : this.bombs[index];
    
    if (entity.classList.contains('active') || entity.classList.contains('pop-down')) {
      return;
    }

    entity.classList.remove('pop-down', 'hit');
    entity.classList.add('active', 'pop-up');
    this.activeEntity = { index, type };

    const displayTime = Math.max(this.currentSpeed * 0.7, 200);
    this.moleTimeout = setTimeout(() => {
      if (this.activeEntity.index === index && this.isRunning && !isGameEnded) {
        this.hideEntity(index, type);
      }
    }, displayTime);
  }

  hideEntity(index, type) {
    if (!type || index === null) return;

    const entity = type === 'mole' ? this.moles[index] : this.bombs[index];
    
    if (entity.classList.contains('active')) {
      entity.classList.remove('pop-up');
      entity.classList.add('pop-down');
      setTimeout(() => {
        if (entity.classList.contains('pop-down')) {
          entity.classList.remove('active', 'pop-down', 'hit');
        }
        if (this.activeEntity.index === index) {
          this.activeEntity = { index: null, type: null };
        }
      }, 100);
    }
  }

  hideAll() {
    for (let i = 0; i < HOLE_COUNT; i++) {
      this.moles[i].classList.remove('active', 'pop-up', 'pop-down', 'hit');
      this.bombs[i].classList.remove('active', 'pop-up', 'pop-down', 'hit');
    }
    this.activeEntity = { index: null, type: null };
  }

  startGameLoop() {
    const nextEntity = () => {
      if (!this.isRunning || isGameEnded) return;

      const holeIndex = this.getAvailableHole();
      if (holeIndex !== null) {
        const isBomb = Math.random() < BOMB_CHANCE;
        const entityType = isBomb ? 'bomb' : 'mole';
        this.showEntity(holeIndex, entityType);
      }

      this.currentSpeed = Math.max(MIN_SPEED, this.currentSpeed - SPEED_INCREASE);
      this.gameInterval = setTimeout(nextEntity, this.currentSpeed);
    };

    nextEntity();
  }

  start() {
    this.score = 0;
    this.currentSpeed = INITIAL_SPEED;
    this.isRunning = true;
    this.activeEntity = { index: null, type: null };
    this.updateScore();
    this.hideAll();
    this.startGameLoop();
  }

  stop() {
    this.isRunning = false;
    if (this.gameInterval) {
      clearTimeout(this.gameInterval);
      this.gameInterval = null;
    }
    if (this.moleTimeout) {
      clearTimeout(this.moleTimeout);
      this.moleTimeout = null;
    }
    this.hideAll();
  }

  reset() {
    this.stop();
    this.score = 0;
    this.currentSpeed = INITIAL_SPEED;
    this.updateScore();
  }
}

let singleBoard = null;
let player1Board = null;
let player2Board = null;

const modeSelectScreen = document.getElementById('modeSelectScreen');
const gameScreen = document.getElementById('gameScreen');
const singlePlayerContainer = document.getElementById('singlePlayerContainer');
const multiPlayerContainer = document.getElementById('multiPlayerContainer');

const singlePlayerBtn = document.getElementById('singlePlayerBtn');
const multiPlayerBtn = document.getElementById('multiPlayerBtn');
const startBtn1 = document.getElementById('startBtn1');
const startMultiBtn = document.getElementById('startMultiBtn');
const backToMenu1 = document.getElementById('backToMenu1');
const backToMenu2 = document.getElementById('backToMenu2');
const showLeaderboardFromMenu = document.getElementById('showLeaderboardFromMenu');

const gameOverModal = document.getElementById('gameOverModal');
const gameOverTitle = document.getElementById('gameOverTitle');
const winnerDisplay = document.getElementById('winnerDisplay');
const winnerAnimation = document.getElementById('winnerAnimation');
const singleFinalScore = document.getElementById('singleFinalScore');
const multiFinalScores = document.getElementById('multiFinalScores');
const finalScore1 = document.getElementById('finalScore1');
const finalScoreP1 = document.getElementById('finalScoreP1');
const finalScoreP2 = document.getElementById('finalScoreP2');
const scoreInput = document.getElementById('scoreInput');
const playerNameInput = document.getElementById('playerName');
const saveScoreBtn = document.getElementById('saveScoreBtn');
const restartBtn = document.getElementById('restartBtn');
const closeModalBtn = document.getElementById('closeModalBtn');

const leaderboardModal = document.getElementById('leaderboardModal');
const leaderboardList = document.getElementById('leaderboardList');
const closeLeaderboardBtn = document.getElementById('closeLeaderboardBtn');

const timerDisplay = document.getElementById('timer');
const multiTimerDisplay = document.getElementById('multiTimer');

function showEffect(effect, text, x, y) {
  effect.textContent = text;
  effect.style.left = x + 'px';
  effect.style.top = y + 'px';
  effect.classList.remove('show');
  void effect.offsetWidth;
  effect.classList.add('show');
}

function updateTimerDisplay() {
  if (gameMode === 'single') {
    timerDisplay.textContent = timeLeft;
  } else {
    multiTimerDisplay.textContent = timeLeft;
  }
}

function startGlobalTimer() {
  timeLeft = GAME_DURATION;
  isGameEnded = false;
  updateTimerDisplay();

  globalTimerInterval = setInterval(() => {
    timeLeft--;
    updateTimerDisplay();

    if (timeLeft <= 0) {
      endAllGames();
    }
  }, 1000);
}

function stopGlobalTimer() {
  if (globalTimerInterval) {
    clearInterval(globalTimerInterval);
    globalTimerInterval = null;
  }
}

function showModeSelect() {
  modeSelectScreen.classList.remove('hidden');
  gameScreen.classList.add('hidden');
  stopGlobalTimer();
  if (singleBoard) singleBoard.reset();
  if (player1Board) player1Board.reset();
  if (player2Board) player2Board.reset();
}

function showSinglePlayer() {
  gameMode = 'single';
  modeSelectScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');
  singlePlayerContainer.classList.remove('hidden');
  multiPlayerContainer.classList.add('hidden');

  if (!singleBoard) {
    singleBoard = new GameBoard('gameBoard1', 1, false);
  } else {
    singleBoard.reset();
  }
}

function showMultiPlayer() {
  gameMode = 'multi';
  modeSelectScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');
  singlePlayerContainer.classList.add('hidden');
  multiPlayerContainer.classList.remove('hidden');

  if (!player1Board) {
    player1Board = new GameBoard('gameBoardP1', 1, true);
  } else {
    player1Board.reset();
  }

  if (!player2Board) {
    player2Board = new GameBoard('gameBoardP2', 2, true);
  } else {
    player2Board.reset();
  }
}

function startSingleGame() {
  if (singleBoard && singleBoard.isRunning) return;
  
  startBtn1.disabled = true;
  startBtn1.textContent = '游戏中...';
  
  startGlobalTimer();
  singleBoard.start();
}

function startMultiGame() {
  if (player1Board && player1Board.isRunning) return;
  
  startMultiBtn.disabled = true;
  startMultiBtn.textContent = '比赛中...';
  
  startGlobalTimer();
  player1Board.start();
  player2Board.start();
}

function endAllGames() {
  isGameEnded = true;
  stopGlobalTimer();

  if (gameMode === 'single') {
    if (singleBoard) {
      singleBoard.stop();
    }
    startBtn1.disabled = false;
    startBtn1.textContent = '开始游戏';
    showSingleGameOver();
  } else {
    if (player1Board) player1Board.stop();
    if (player2Board) player2Board.stop();
    startMultiBtn.disabled = false;
    startMultiBtn.textContent = '开始比赛';
    showMultiGameOver();
  }
}

function showSingleGameOver() {
  gameOverTitle.textContent = '游戏结束!';
  winnerDisplay.classList.add('hidden');
  singleFinalScore.classList.remove('hidden');
  multiFinalScores.classList.add('hidden');
  scoreInput.classList.remove('hidden');
  finalScore1.textContent = singleBoard ? singleBoard.score : 0;
  playerNameInput.value = '';
  saveScoreBtn.disabled = false;
  gameOverModal.classList.remove('hidden');
}

function showMultiGameOver() {
  const score1 = player1Board ? player1Board.score : 0;
  const score2 = player2Board ? player2Board.score : 0;

  gameOverTitle.textContent = '比赛结束!';
  winnerDisplay.classList.remove('hidden');
  singleFinalScore.classList.add('hidden');
  multiFinalScores.classList.remove('hidden');
  scoreInput.classList.add('hidden');

  finalScoreP1.textContent = score1;
  finalScoreP2.textContent = score2;

  if (score1 > score2) {
    winnerAnimation.textContent = '🎉 玩家1 胜利! 🎉';
    winnerAnimation.style.color = '#4facfe';
  } else if (score2 > score1) {
    winnerAnimation.textContent = '🎉 玩家2 胜利! 🎉';
    winnerAnimation.style.color = '#f5576c';
  } else {
    winnerAnimation.textContent = '🤝 平局! 🤝';
    winnerAnimation.style.color = '#764ba2';
  }

  gameOverModal.classList.remove('hidden');
}

function hideGameOverModal() {
  gameOverModal.classList.add('hidden');
}

async function loadLeaderboard() {
  try {
    const response = await fetch('/api/leaderboard');
    const leaderboard = await response.json();
    
    if (leaderboard.length === 0) {
      leaderboardList.innerHTML = '<p>暂无记录，快来挑战吧！</p>';
      return;
    }
    
    leaderboardList.innerHTML = leaderboard.map((item, index) => `
      <div class="leaderboard-item">
        <span class="rank">${index + 1}</span>
        <span class="name">${escapeHtml(item.playerName)}</span>
        <span class="score">${item.score} 分</span>
      </div>
    `).join('');
  } catch (error) {
    leaderboardList.innerHTML = '<p>加载失败，请稍后重试</p>';
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function saveScore() {
  const playerName = playerNameInput.value.trim();
  
  if (!playerName) {
    alert('请输入您的名字！');
    return;
  }
  
  saveScoreBtn.disabled = true;
  const currentScore = singleBoard ? singleBoard.score : 0;
  
  try {
    const response = await fetch('/api/leaderboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        playerName: playerName,
        score: currentScore
      })
    });
    
    const result = await response.json();
    
    if (result.success) {
      scoreInput.classList.add('hidden');
      alert('分数保存成功！');
    } else {
      alert('保存失败: ' + (result.error || '未知错误'));
    }
  } catch (error) {
    alert('保存失败，请稍后重试');
  }
  
  saveScoreBtn.disabled = false;
}

function handleDocumentClick(e) {
  if (isGameEnded) return;
  
  let target = e.target;
  while (target && target !== document) {
    if (target.dataset && (target.dataset.hole !== undefined || 
        target.dataset.mole !== undefined ||
        target.dataset.bomb !== undefined) {
      return;
    }
    target = target.parentElement;
  }

  if (gameMode === 'single' && singleBoard && singleBoard.isRunning) {
    singleBoard.score = Math.max(0, singleBoard.score + SCORE_MISS);
    singleBoard.updateScore();
    showEffect(document.getElementById('missEffect'), `${SCORE_MISS}`, e.clientX, e.clientY);
  }
}

singlePlayerBtn.addEventListener('click', showSinglePlayer);
multiPlayerBtn.addEventListener('click', showMultiPlayer);

startBtn1.addEventListener('click', startSingleGame);
startMultiBtn.addEventListener('click', startMultiGame);

backToMenu1.addEventListener('click', showModeSelect);
backToMenu2.addEventListener('click', showModeSelect);

showLeaderboardFromMenu.addEventListener('click', () => {
  loadLeaderboard();
  leaderboardModal.classList.remove('hidden');
});

restartBtn.addEventListener('click', () => {
  hideGameOverModal();
  if (gameMode === 'single') {
    startSingleGame();
  } else {
    startMultiGame();
  }
});

closeModalBtn.addEventListener('click', hideGameOverModal);
saveScoreBtn.addEventListener('click', saveScore);

closeLeaderboardBtn.addEventListener('click', () => {
  leaderboardModal.classList.add('hidden');
});

gameOverModal.addEventListener('click', (e) => {
  if (e.target === gameOverModal) {
    hideGameOverModal();
  }
});

leaderboardModal.addEventListener('click', (e) => {
  if (e.target === leaderboardModal) {
    leaderboardModal.classList.add('hidden');
  }
});

playerNameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    saveScore();
  }
});

document.addEventListener('click', handleDocumentClick);

document.addEventListener('touchstart', (e) => {
  if (isGameEnded) return;
  
  const now = Date.now();
  if (now - lastTouchTime < TOUCH_COOLDOWN) {
    return;
  }

  let target = e.target;
  let foundHole = false;
  while (target && target !== document) {
    if (target.dataset && (target.dataset.hole !== undefined || 
        target.dataset.mole !== undefined ||
        target.dataset.bomb !== undefined)) {
      foundHole = true;
      break;
    }
    target = target.parentElement;
  }

  if (!foundHole && gameMode === 'single' && singleBoard && singleBoard.isRunning) {
    lastTouchTime = now;
    const touch = e.touches[0];
    singleBoard.score = Math.max(0, singleBoard.score + SCORE_MISS);
    singleBoard.updateScore();
    showEffect(document.getElementById('missEffect'), `${SCORE_MISS}`, touch.clientX, touch.clientY);
  }
}, { passive: true });

showModeSelect();
