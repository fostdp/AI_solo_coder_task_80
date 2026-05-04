const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const LEADERBOARD_FILE = path.join(__dirname, 'leaderboard.json');

function readLeaderboard() {
  if (!fs.existsSync(LEADERBOARD_FILE)) {
    return [];
  }
  const data = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
  return JSON.parse(data);
}

function writeLeaderboard(leaderboard) {
  fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboard, null, 2), 'utf8');
}

app.get('/api/leaderboard', (req, res) => {
  const leaderboard = readLeaderboard();
  leaderboard.sort((a, b) => b.score - a.score);
  res.json(leaderboard.slice(0, 10));
});

app.post('/api/leaderboard', (req, res) => {
  const { playerName, score } = req.body;
  
  if (typeof playerName !== 'string' || playerName.trim() === '') {
    return res.status(400).json({ error: 'Player name is required' });
  }
  
  if (typeof score !== 'number' || score < 0) {
    return res.status(400).json({ error: 'Invalid score' });
  }
  
  const leaderboard = readLeaderboard();
  leaderboard.push({
    playerName: playerName.trim(),
    score,
    date: new Date().toISOString()
  });
  
  leaderboard.sort((a, b) => b.score - a.score);
  writeLeaderboard(leaderboard.slice(0, 100));
  
  res.json({ success: true, message: 'Score saved successfully' });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`打地鼠游戏服务器运行在 http://localhost:${PORT}`);
});
