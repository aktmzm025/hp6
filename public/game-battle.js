// public/game-battle.js - 홈페이지와 STS 연동용 전투 시스템
class GameBattleManager {
    constructor() {
        this.STS_BASE_URL = 'http://localhost:8090'; // STS 서버 주소
        this.currentUser = null;
        this.battleSession = null;
        this.isLoggedIn = false;
    }

    // 홈페이지 로그인 정보로 STS 연동 로그인
    async loginToGameServer(username, password) {
        try {
            Loading.show('게임 서버 연결 중...');
            
            const response = await fetch(`${this.STS_BASE_URL}/api/user/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            });

            const data = await response.json();
            Loading.hide();

            if (data.success) {
                this.currentUser = data.userData;
                this.isLoggedIn = true;
                console.log('✅ 게임 서버 로그인 성공:', this.currentUser);
                
                Notification.success(`환영합니다, ${this.currentUser.Using_Character}!`);
                this.showGameInterface();
                return true;
            } else {
                Notification.error('게임 서버 로그인 실패: ' + data.message);
                return false;
            }
        } catch (error) {
            Loading.hide();
            console.error('게임 서버 연결 오류:', error);
            Notification.error('게임 서버에 연결할 수 없습니다.');
            return false;
        }
    }

    // 홈페이지 로그인 상태 확인 후 게임 시작
    async startGameFromHomepage() {
        const user = AuthManager.getCurrentUser();
        
        if (!user) {
            Notification.error('먼저 로그인해주세요.');
            return;
        }

        console.log('🎮 홈페이지 로그인 사용자로 게임 시작:', user);
        
        // 홈페이지 로그인 정보로 게임 서버에 로그인 시도
        const gameLoginSuccess = await this.loginToGameServer(user.username, 'homepage_login');
        
        if (gameLoginSuccess) {
            this.showBattleInterface();
        }
    }

    // 게임 인터페이스 표시
    showGameInterface() {
        const gameContainer = Utils.$('#gameContainer') || this.createGameContainer();
        
        gameContainer.innerHTML = `
            <div class="game-interface">
                <div class="player-info">
                    <h3>👤 ${this.currentUser.Using_Character}</h3>
                    <div class="stats">
                        <div class="stat">💖 HP: ${this.currentUser.curr_hp}/${this.currentUser.max_hp}</div>
                        <div class="stat">⚔️ 공격력: ${this.currentUser.atk}</div>
                        <div class="stat">🍀 행운: ${this.currentUser.luck}</div>
                        <div class="stat">💰 골드: ${this.currentUser.gold}</div>
                    </div>
                    <div class="location">
                        📍 위치: ${this.currentUser.WhereSession} 세션 ${this.currentUser.WhereStage} 스테이지
                    </div>
                </div>
                
                <div class="game-actions">
                    <button class="btn-primary" onclick="gameBattle.startBattle()">🎯 전투 시작</button>
                    <button class="btn-secondary" onclick="gameBattle.spawnBoss('fire')">🔥 화염 보스 소환</button>
                    <button class="btn-secondary" onclick="gameBattle.spawnBoss('water')">💧 물 보스 소환</button>
                    <button class="btn-secondary" onclick="gameBattle.spawnBoss('grass')">🌿 자연 보스 소환</button>
                </div>
                
                <div id="battleArea" class="battle-area" style="display: none;">
                    <div id="battleLog" class="battle-log"></div>
                    <div id="skillSelection" class="skill-selection"></div>
                    <div id="monsterInfo" class="monster-info"></div>
                </div>
            </div>
        `;
    }

    // 전투 시작 (홈페이지 로그인 연동)
    async startBattle() {
        if (!this.isLoggedIn) {
            Notification.error('먼저 게임에 로그인해주세요.');
            return;
        }

        try {
            Loading.show('전투 준비 중...');
            
            const response = await fetch(`${this.STS_BASE_URL}/battle/start-with-login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: this.currentUser.ID,
                    password: 'homepage_login'
                })
            });

            const data = await response.json();
            Loading.hide();

            if (data.stage === 'battleReady') {
                this.battleSession = data;
                this.showBattleInterface();
                this.updateBattleDisplay(data);
                Notification.success('전투가 시작되었습니다!');
            } else {
                Notification.error('전투 시작 실패: ' + (data.error || '알 수 없는 오류'));
            }
        } catch (error) {
            Loading.hide();
            console.error('전투 시작 오류:', error);
            Notification.error('전투 시작 중 오류가 발생했습니다.');
        }
    }

    // 보스 소환
    async spawnBoss(bossType) {
        if (!this.isLoggedIn) {
            Notification.error('먼저 게임에 로그인해주세요.');
            return;
        }

        try {
            Loading.show(`${bossType} 보스 소환 중...`);
            
            // 먼저 기본 전투 시작
            await this.startBattle();
            
            // 보스 소환 요청
            const bossIds = { fire: 100001, water: 100002, grass: 100003 };
            const response = await fetch(`${this.STS_BASE_URL}/battle/spawn-boss?PlayerID=${this.currentUser.ID}&BossID=${bossIds[bossType]}`, {
                method: 'POST'
            });

            const data = await response.json();
            Loading.hide();

            if (data.stage === 'bossSpawned') {
                this.battleSession = data;
                this.updateBattleDisplay(data);
                Notification.success(`${bossType} 보스가 소환되었습니다!`);
            } else {
                Notification.error('보스 소환 실패: ' + (data.error || '알 수 없는 오류'));
            }
        } catch (error) {
            Loading.hide();
            console.error('보스 소환 오류:', error);
            Notification.error('보스 소환 중 오류가 발생했습니다.');
        }
    }

    // 전투 인터페이스 표시
    showBattleInterface() {
        const battleArea = Utils.$('#battleArea');
        if (battleArea) {
            battleArea.style.display = 'block';
            this.setupSkillSelection();
        }
    }

    // 스킬 선택 인터페이스 설정
    setupSkillSelection() {
        const skillSelection = Utils.$('#skillSelection');
        const skills = [
            { id: 'SKILL_001', name: '화염구', element: 'Fire', description: '불 속성 공격' },
            { id: 'SKILL_002', name: '얼음 화살', element: 'Water', description: '물 속성 공격' },
            { id: 'SKILL_003', name: '가시 덩굴', element: 'Grass', description: '풀 속성 공격' },
            { id: 'SKILL_004', name: '기본 공격', element: 'None', description: '무속성 공격' }
        ];

        skillSelection.innerHTML = `
            <h4>🎯 스킬 선택</h4>
            <div class="skills">
                ${skills.map(skill => `
                    <button class="skill-btn" onclick="gameBattle.useSkill('${skill.id}', 0)">
                        <div class="skill-name">${skill.name}</div>
                        <div class="skill-desc">${skill.description}</div>
                    </button>
                `).join('')}
            </div>
        `;
    }

    // 스킬 사용
    async useSkill(skillId, targetIndex = 0) {
        if (!this.battleSession) {
            Notification.error('전투가 시작되지 않았습니다.');
            return;
        }

        try {
            Loading.show('스킬 사용 중...');
            
            const response = await fetch(`${this.STS_BASE_URL}/battle/battle?PlayerID=${this.currentUser.ID}&SkillID=${skillId}&targetIndex=${targetIndex}`, {
                method: 'POST'
            });

            const data = await response.json();
            Loading.hide();

            if (data.stage === 'battleContinue') {
                this.updateBattleDisplay(data);
                this.addBattleLog(data.battleResult);
            } else if (data.stage === 'battleEnded') {
                this.endBattle(data);
            } else {
                Notification.error('전투 진행 실패: ' + (data.error || '알 수 없는 오류'));
            }
        } catch (error) {
            Loading.hide();
            console.error('스킬 사용 오류:', error);
            Notification.error('스킬 사용 중 오류가 발생했습니다.');
        }
    }

    // 전투 종료 (진행 상황 저장 포함)
    async endBattle(battleData) {
        try {
            Loading.show('전투 결과 처리 중...');
            
            const response = await fetch(`${this.STS_BASE_URL}/battle/end-with-save?PlayerID=${this.currentUser.ID}`, {
                method: 'POST'
            });

            const data = await response.json();
            Loading.hide();

            if (data.stage === 'completed') {
                this.showBattleResult(data);
                this.resetBattleInterface();
            } else {
                Notification.error('전투 종료 처리 실패: ' + (data.error || '알 수 없는 오류'));
            }
        } catch (error) {
            Loading.hide();
            console.error('전투 종료 오류:', error);
            Notification.error('전투 종료 중 오류가 발생했습니다.');
        }
    }

    // 전투 결과 표시
    showBattleResult(data) {
        const result = data.battleResult;
        const rewards = data.rewards;
        
        let resultMessage = '';
        if (result === 'Victory') {
            resultMessage = `
                <div class="victory-result">
                    <h2>🏆 승리!</h2>
                    <p>${rewards.message}</p>
                    ${rewards.gold ? `<div class="reward">💰 획득 골드: ${Utils.formatNumber(rewards.gold)}</div>` : ''}
                </div>
            `;
        } else {
            resultMessage = `
                <div class="defeat-result">
                    <h2>💀 패배...</h2>
                    <p>다시 도전해보세요!</p>
                </div>
            `;
        }

        Modal.open('battleResultModal', resultMessage);
        
        // 사용자 정보 업데이트
        this.refreshUserInfo();
    }

    // 사용자 정보 새로고침
    async refreshUserInfo() {
        try {
            const response = await fetch(`${this.STS_BASE_URL}/api/user/info/${this.currentUser.ID}`);
            const data = await response.json();
            
            if (data.success) {
                this.currentUser = data.userData;
                this.showGameInterface(); // 인터페이스 업데이트
            }
        } catch (error) {
            console.error('사용자 정보 새로고침 오류:', error);
        }
    }

    // 전투 디스플레이 업데이트
    updateBattleDisplay(data) {
        const battleStatus = data.battleStatus || data.updateStatus;
        
        if (battleStatus) {
            // 플레이어 정보 업데이트
            const playerInfo = Utils.$('.player-info .stats');
            if (playerInfo) {
                playerInfo.innerHTML = `
                    <div class="stat">💖 HP: ${battleStatus.playerHp}/${this.currentUser.max_hp}</div>
                    <div class="stat">⚔️ 공격력: ${this.currentUser.atk}</div>
                    <div class="stat">🍀 행운: ${this.currentUser.luck}</div>
                    <div class="stat">💰 골드: ${this.currentUser.gold}</div>
                `;
            }

            // 몬스터 정보 업데이트
            this.updateMonsterInfo(battleStatus);
        }
    }

    // 몬스터 정보 업데이트
    updateMonsterInfo(battleStatus) {
        const monsterInfo = Utils.$('#monsterInfo');
        if (!monsterInfo) return;

        const monsters = battleStatus.monsterDetails || [];
        
        if (monsters.length === 0) {
            monsterInfo.innerHTML = '<p>모든 몬스터를 물리쳤습니다!</p>';
            return;
        }

        monsterInfo.innerHTML = `
            <h4>👹 적 정보</h4>
            <div class="monsters">
                ${monsters.map((monster, index) => `
                    <div class="monster-card ${monster.statusEffects && Object.keys(monster.statusEffects).length > 0 ? 'has-status' : ''}">
                        <div class="monster-name">${monster.name}</div>
                        <div class="monster-hp">💖 ${monster.hp}/${monster.maxHp}</div>
                        <div class="monster-element">속성: ${monster.element}</div>
                        ${monster.special ? `<div class="monster-special">✨ ${monster.special}</div>` : ''}
                        ${monster.statusEffects && Object.keys(monster.statusEffects).length > 0 ? 
                            `<div class="status-effects">
                                ${Object.entries(monster.statusEffects).map(([effect, turns]) => 
                                    `<span class="status-effect">${effect}(${turns}턴)</span>`
                                ).join('')}
                            </div>` : ''
                        }
                        <button class="target-btn" onclick="gameBattle.selectTarget(${index})">타겟 선택</button>
                    </div>
                `).join('')}
            </div>
        `;
    }

    // 타겟 선택
    selectTarget(targetIndex) {
        this.selectedTarget = targetIndex;
        Utils.$('.monster-card').forEach((card, index) => {
            if (index === targetIndex) {
                card.classList.add('selected');
            } else {
                card.classList.remove('selected');
            }
        });
        Notification.info(`타겟 ${targetIndex + 1}번을 선택했습니다.`);
    }

    // 전투 로그 추가
    addBattleLog(battleResult) {
        const battleLog = Utils.$('#battleLog');
        if (!battleLog) return;

        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        logEntry.innerHTML = `
            <div class="log-message">${battleResult.Message}</div>
            ${battleResult.damage > 0 ? `<div class="log-damage">💥 ${battleResult.damage} 피해</div>` : ''}
        `;
        
        battleLog.appendChild(logEntry);
        battleLog.scrollTop = battleLog.scrollHeight;
    }

    // 전투 인터페이스 리셋
    resetBattleInterface() {
        const battleArea = Utils.$('#battleArea');
        if (battleArea) {
            battleArea.style.display = 'none';
        }
        
        this.battleSession = null;
        this.selectedTarget = 0;
    }

    // 게임 컨테이너 생성
    createGameContainer() {
        const container = document.createElement('div');
        container.id = 'gameContainer';
        container.className = 'game-container';
        document.body.appendChild(container);
        return container;
    }
}

// 전역 인스턴스 생성
const gameBattle = new GameBattleManager();

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', function() {
    // 전투 결과 모달 생성
    if (!Utils.$('#battleResultModal')) {
        const modal = document.createElement('div');
        modal.id = 'battleResultModal';
        modal.className = 'modal';
        modal.innerHTML = `
            <div class="modal-content">
                <span class="close">&times;</span>
                <div id="battleResultContent"></div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    // 게임 페이지에서 자동 시작
    if (location.pathname.includes('game-play.html')) {
        setTimeout(() => {
            if (AuthManager.isLoggedIn()) {
                const startGameBtn = document.createElement('button');
                startGameBtn.className = 'btn-primary';
                startGameBtn.textContent = '🎮 게임 서버 연결';
                startGameBtn.onclick = () => gameBattle.startGameFromHomepage();
                
                const gameContainer = Utils.$('.game-play-container') || Utils.$('.main-content');
                if (gameContainer) {
                    gameContainer.appendChild(startGameBtn);
                }
            }
        }, 1000);
    }
});

// CSS 스타일 추가
const gameStyles = `
<style>
.game-interface {
    background: white;
    border-radius: 15px;
    padding: 20px;
    margin: 20px 0;
    box-shadow: 0 5px 15px rgba(0,0,0,0.1);
}

.player-info {
    background: linear-gradient(135deg, #667eea, #764ba2);
    color: white;
    padding: 20px;
    border-radius: 10px;
    margin-bottom: 20px;
}

.player-info h3 {
    margin: 0 0 15px 0;
    font-size: 24px;
}

.stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 10px;
    margin-bottom: 10px;
}

.stat {
    background: rgba(255,255,255,0.2);
    padding: 8px 12px;
    border-radius: 8px;
    font-weight: 600;
}

.location {
    background: rgba(255,255,255,0.1);
    padding: 10px;
    border-radius: 8px;
    text-align: center;
}

.game-actions {
    display: flex;
    gap: 15px;
    margin-bottom: 20px;
    flex-wrap: wrap;
}

.battle-area {
    border: 2px solid #eee;
    border-radius: 10px;
    padding: 20px;
}

.skill-selection {
    margin-bottom: 20px;
}

.skills {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 10px;
}

.skill-btn {
    background: linear-gradient(135deg, #4facfe, #00f2fe);
    color: white;
    border: none;
    padding: 15px;
    border-radius: 10px;
    cursor: pointer;
    transition: transform 0.2s;
}

.skill-btn:hover {
    transform: translateY(-2px);
}

.skill-name {
    font-weight: bold;
    margin-bottom: 5px;
}

.skill-desc {
    font-size: 12px;
    opacity: 0.9;
}

.monster-info {
    margin-bottom: 20px;
}

.monsters {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 15px;
}

.monster-card {
    background: #f8f9fa;
    border: 2px solid #dee2e6;
    border-radius: 10px;
    padding: 15px;
    transition: all 0.3s;
}

.monster-card.selected {
    border-color: #007bff;
    background: #e3f2fd;
}

.monster-card.has-status {
    border-left: 4px solid #ff6b6b;
}

.monster-name {
    font-weight: bold;
    font-size: 16px;
    margin-bottom: 8px;
}

.monster-hp {
    color: #e74c3c;
    font-weight: 600;
    margin-bottom: 5px;
}

.monster-element {
    color: #3498db;
    font-size: 14px;
    margin-bottom: 5px;
}

.monster-special {
    color: #f39c12;
    font-size: 12px;
    font-style: italic;
    margin-bottom: 10px;
}

.status-effects {
    margin-bottom: 10px;
}

.status-effect {
    background: #ff6b6b;
    color: white;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 11px;
    margin-right: 5px;
}

.target-btn {
    background: #28a745;
    color: white;
    border: none;
    padding: 8px 16px;
    border-radius: 5px;
    cursor: pointer;
    width: 100%;
}

.target-btn:hover {
    background: #218838;
}

.battle-log {
    max-height: 200px;
    overflow-y: auto;
    background: #f8f9fa;
    padding: 15px;
    border-radius: 8px;
    margin-bottom: 20px;
}

.log-entry {
    margin-bottom: 10px;
    padding: 8px;
    background: white;
    border-radius: 5px;
    border-left: 3px solid #007bff;
}

.log-message {
    font-weight: 600;
}

.log-damage {
    color: #e74c3c;
    font-size: 14px;
    margin-top: 5px;
}

.victory-result {
    text-align: center;
    color: #28a745;
}

.defeat-result {
    text-align: center;
    color: #dc3545;
}

.reward {
    background: #fff3cd;
    border: 1px solid #ffeaa7;
    padding: 10px;
    border-radius: 5px;
    margin: 10px 0;
    font-weight: bold;
}
</style>
`;

// 스타일 주입
if (!document.querySelector('#gameStyles')) {
    const styleElement = document.createElement('div');
    styleElement.id = 'gameStyles';
    styleElement.innerHTML = gameStyles;
    document.head.appendChild(styleElement);
}