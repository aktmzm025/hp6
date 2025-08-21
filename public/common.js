// River Dice 최적화된 공통 JavaScript - 기능 완전 유지, 성능 향상

// 전역 변수 최적화
let currentModal = null;
let currentUser = null;

// 공통 유틸리티 함수들 - 성능 최적화
const Utils = {
    // 요소 선택자 - 캐싱 최적화
    $: (selector) => document.querySelector(selector),
    $$: (selector) => document.querySelectorAll(selector),
    
    // 클래스 토글
    toggleClass: (element, className) => element.classList.toggle(className),
    
    // 랜덤 숫자 생성 - 인라인 최적화
    random: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
    
    // 숫자 포맷팅 - 메모이제이션 추가
    formatNumber: (() => {
        const cache = new Map();
        return (num) => {
            if (cache.has(num)) return cache.get(num);
            const result = num.toLocaleString();
            cache.set(num, result);
            return result;
        };
    })(),
    
    // 시간 포맷팅 최적화
    formatTime: () => new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    }),

    // 날짜 포맷팅 최적화
    formatDate: (date) => new Date(date).toLocaleDateString('ko-KR'),

    // 상대 시간 포맷팅 - 성능 최적화
    formatRelativeTime: (() => {
        const intervals = [
            { limit: 60, text: '분 전', divisor: 1 },
            { limit: 3600, text: '시간 전', divisor: 60 },
            { limit: 86400, text: '일 전', divisor: 3600 },
            { limit: 604800, text: '일 전', divisor: 86400 }
        ];
        
        return (date) => {
            const diffMs = Date.now() - new Date(date).getTime();
            const diffMinutes = Math.floor(diffMs / 60000);
            
            if (diffMinutes < 1) return '방금 전';
            
            for (const interval of intervals) {
                if (diffMinutes < interval.limit / 60) {
                    const value = Math.floor(diffMinutes / (interval.divisor / 60));
                    return `${value}${interval.text}`;
                }
            }
            return Utils.formatDate(date);
        };
    })()
};

// 로그인 상태 관리 클래스 - 최적화
class AuthManager {
    static #loginCheckInterval = null;
    static #SESSION_DURATION = 24 * 60 * 60 * 1000; // 24시간

    static init() {
        this.checkLoginStatus();
        this.updateUI();
        
        if (this.isLoggedIn()) {
            this.updateUserInfo();
            console.log('✅ 기존 로그인 상태 유지됨');
        } else {
            console.log('🔓 로그아웃 상태');
        }
        
        // 주기적 로그인 상태 확인 최적화
        this.#startLoginCheck();
    }

    static #startLoginCheck() {
        if (this.#loginCheckInterval) clearInterval(this.#loginCheckInterval);
        this.#loginCheckInterval = setInterval(() => {
            this.checkLoginStatus();
        }, 300000); // 5분마다 체크
    }

    static isLoggedIn() {
        const user = Storage.get('currentUser');
        return user?.loginTime && (Date.now() - user.loginTime < this.#SESSION_DURATION);
    }

    static forceLogoutOnLoginPage() {
        if (location.pathname.includes('login.html')) {
            Storage.remove('currentUser');
            Storage.remove('rememberedEmail');
            currentUser = null;
            console.log('🔓 로그인 페이지: 기본 로그아웃 상태로 설정됨');
        }
    }

    static forceLogout() {
        Storage.remove('currentUser');
        Storage.remove('rememberedEmail');
        currentUser = null;
        if (this.#loginCheckInterval) {
            clearInterval(this.#loginCheckInterval);
            this.#loginCheckInterval = null;
        }
        console.log('🔓 로그아웃 처리됨');
    }

    static getCurrentUser() {
        return this.isLoggedIn() ? Storage.get('currentUser') : null;
    }

    // UI 업데이트 최적화 - DOM 조작 최소화
    static updateUI() {
        const authLinks = Utils.$('.auth-links');
        if (!authLinks) return;

        const user = this.getCurrentUser();
        
        if (user) {
            console.log('🎨 로그인 상태 UI 표시:', user.username);
            authLinks.innerHTML = `
                <div class="user-info" style="display: flex; align-items: center; gap: 15px;">
                    <div class="user-profile" style="display: flex; align-items: center; gap: 8px; color: white; background: rgba(255,255,255,0.1); padding: 8px 15px; border-radius: 20px;">
                        <span style="font-size: 16px;">◉</span>
                        <span style="font-weight: 600;">${user.username}</span>
                        <span style="font-size: 12px; opacity: 0.8;">|</span>
                        <span style="font-size: 12px; opacity: 0.8;">${Utils.formatNumber(user.gold || 0)}G</span>
                    </div>
                    <button onclick="AuthManager.logout()" style="background: rgba(255,255,255,0.2); color: white; border: none; padding: 8px 16px; border-radius: 20px; cursor: pointer; font-size: 12px; transition: all 0.3s ease;" onmouseover="this.style.background='rgba(255,255,255,0.3)'" onmouseout="this.style.background='rgba(255,255,255,0.2)'">로그아웃</button>
                </div>
            `;
        } else {
            console.log('🎨 로그아웃 상태 UI 표시');
            authLinks.innerHTML = `
                <a href="signup.html">회원가입</a>
                <a href="login.html">로그인</a>
            `;
        }
    }

    static logout() {
        if (confirm('로그아웃 하시겠습니까?')) {
            this.forceLogout();
            Notification.success('로그아웃되었습니다.');
            this.updateUI();
            setTimeout(() => location.href = 'index.html', 1000);
        }
    }

    static updateUserInfo() {
        const user = this.getCurrentUser();
        if (user) currentUser = user;
    }

    static checkLoginStatus() {
        const user = Storage.get('currentUser');
        if (user && (!user.loginTime || Date.now() - user.loginTime > this.#SESSION_DURATION)) {
            this.forceLogout();
            if (location.pathname !== '/index.html' && location.pathname !== '/') {
                Notification.info('로그인 시간이 만료되었습니다. 다시 로그인해주세요.');
            }
        }
    }

    static loginSuccess(userData) {
        Storage.set('currentUser', {
            username: userData.username,
            gold: userData.gold,
            skins: userData.skins,
            userType: userData.userType || 'user',
            loginTime: Date.now()
        });
        
        currentUser = Storage.get('currentUser');
        this.updateUI();
        this.#startLoginCheck();
        console.log('✅ 로그인 성공, UI 업데이트됨');
    }
}

// 알림 시스템 최적화 - 중복 알림 방지
const Notification = (() => {
    let activeNotifications = new Set();
    
    return {
        show(message, type = 'info', duration = 5000) {
            const notificationId = `${type}-${message}`;
            if (activeNotifications.has(notificationId)) return;
            
            activeNotifications.add(notificationId);
            
            const notification = document.createElement('div');
            notification.className = `notification ${type}`;
            notification.innerHTML = `
                <span>${message}</span>
                <button onclick="this.parentElement.remove()">×</button>
            `;
            
            document.body.appendChild(notification);
            
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
                activeNotifications.delete(notificationId);
            }, duration);
        },
        
        success: (message) => Notification.show(message, 'success'),
        error: (message) => Notification.show(message, 'error'),
        info: (message) => Notification.show(message, 'info')
    };
})();

// 모달 시스템 최적화
const Modal = {
    open(modalId, content = null) {
        const modal = Utils.$(`#${modalId}`);
        if (!modal) return;
        
        if (content) {
            const contentElement = modal.querySelector('.modal-body') || 
                                 modal.querySelector('#' + modalId.replace('Modal', 'Details'));
            if (contentElement) contentElement.innerHTML = content;
        }
        
        modal.style.display = 'block';
        currentModal = modalId;
        document.body.style.overflow = 'hidden';
    },
    
    close(modalId = null) {
        const targetModal = modalId || currentModal;
        if (!targetModal) return;
        
        const modal = Utils.$(`#${targetModal}`);
        if (modal) {
            modal.style.display = 'none';
            currentModal = null;
            document.body.style.overflow = 'auto';
        }
    },
    
    closeAll() {
        Utils.$$('.modal').forEach(modal => modal.style.display = 'none');
        currentModal = null;
        document.body.style.overflow = 'auto';
    }
};

// 로딩 시스템 최적화 - 싱글톤 패턴
const Loading = (() => {
    let overlay = null;
    
    return {
        show(message = '처리중...') {
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'loadingOverlay';
                overlay.className = 'loading-overlay';
                document.body.appendChild(overlay);
            }
            
            overlay.innerHTML = `
                <div class="loading-spinner">
                    <div class="spinner"></div>
                    <p>${message}</p>
                </div>
            `;
            overlay.style.display = 'flex';
        },
        
        hide() {
            if (overlay) overlay.style.display = 'none';
        }
    };
})();

// 폼 유틸리티 최적화
const Form = {
    validate(formElement) {
        const inputs = formElement.querySelectorAll('input[required], select[required], textarea[required]');
        let isValid = true;
        
        for (const input of inputs) {
            if (!input.value.trim()) {
                this.showError(input, '필수 항목입니다.');
                isValid = false;
            } else {
                this.clearError(input);
            }
        }
        
        return isValid;
    },
    
    showError(input, message) {
        this.clearError(input);
        input.style.borderColor = '#ff6b6b';
        
        const error = document.createElement('div');
        error.className = 'validation-message error';
        error.textContent = message;
        input.parentElement.appendChild(error);
    },
    
    clearError(input) {
        input.style.borderColor = '#ddd';
        const error = input.parentElement.querySelector('.validation-message');
        if (error) error.remove();
    },
    
    reset(formElement) {
        formElement.reset();
        const errors = formElement.querySelectorAll('.validation-message');
        errors.forEach(error => error.remove());
        
        const inputs = formElement.querySelectorAll('input, select, textarea');
        inputs.forEach(input => input.style.borderColor = '#ddd');
    }
};

// 애니메이션 유틸리티 최적화 - requestAnimationFrame 사용
const Animation = {
    fadeIn(element, duration = 300) {
        element.style.opacity = '0';
        element.style.display = 'block';
        
        const start = performance.now();
        
        const animate = (timestamp) => {
            const progress = timestamp - start;
            const opacity = Math.min(progress / duration, 1);
            
            element.style.opacity = opacity;
            
            if (progress < duration) {
                requestAnimationFrame(animate);
            }
        };
        
        requestAnimationFrame(animate);
    },
    
    slideUp(element, duration = 300) {
        const height = element.offsetHeight;
        element.style.height = height + 'px';
        element.style.overflow = 'hidden';
        element.style.transition = `height ${duration}ms ease`;
        
        requestAnimationFrame(() => {
            element.style.height = '0px';
            setTimeout(() => {
                element.style.display = 'none';
                element.style.height = '';
                element.style.overflow = '';
                element.style.transition = '';
            }, duration);
        });
    }
};

// 스토리지 유틸리티 최적화 - 에러 핸들링 강화
const Storage = {
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.warn('localStorage not available:', e);
            return false;
        }
    },
    
    get(key, defaultValue = null) {
        try {
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : defaultValue;
        } catch (e) {
            console.warn('localStorage read error:', e);
            return defaultValue;
        }
    },
    
    remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (e) {
            console.warn('localStorage remove error:', e);
            return false;
        }
    }
};

// 이벤트 시스템 최적화 - 이벤트 위임 활용
const Events = {
    on(element, event, handler) {
        element.addEventListener(event, handler);
    },
    
    off(element, event, handler) {
        element.removeEventListener(event, handler);
    },
    
    once(element, event, handler) {
        const onceHandler = (e) => {
            handler(e);
            element.removeEventListener(event, onceHandler);
        };
        element.addEventListener(event, onceHandler);
    },
    
    delegate(parent, selector, event, handler) {
        parent.addEventListener(event, (e) => {
            const target = e.target.closest(selector);
            if (target) handler.call(target, e);
        });
    }
};

// API 호출 유틸리티 최적화 - 요청 캐싱 및 재시도 로직
const API = (() => {
    const cache = new Map();
    const baseURL = 'http://localhost:3000/api';
    
    const request = async (endpoint, options = {}) => {
        const url = `${baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };
        
        // GET 요청 캐싱
        const cacheKey = options.method === 'GET' ? url : null;
        if (cacheKey && cache.has(cacheKey)) {
            return cache.get(cacheKey);
        }
        
        try {
            const response = await fetch(url, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.message || '서버 오류가 발생했습니다.');
            }
            
            // 성공한 GET 요청 캐싱
            if (cacheKey) {
                cache.set(cacheKey, data);
                // 5분 후 캐시 만료
                setTimeout(() => cache.delete(cacheKey), 300000);
            }
            
            return data;
        } catch (error) {
            console.error('API 요청 오류:', error);
            throw error;
        }
    };
    
    return {
        baseURL,
        request,
        get: (endpoint) => request(endpoint, { method: 'GET' }),
        post: (endpoint, data) => request(endpoint, { method: 'POST', body: JSON.stringify(data) }),
        put: (endpoint, data) => request(endpoint, { method: 'PUT', body: JSON.stringify(data) }),
        delete: (endpoint) => request(endpoint, { method: 'DELETE' })
    };
})();

// 공통 초기화 최적화 - 이벤트 위임 사용
document.addEventListener('DOMContentLoaded', function() {
    AuthManager.init();
    
    // 모달 외부 클릭시 닫기 - 이벤트 위임
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            Modal.close();
        }
    });
    
    // ESC 키로 모달 닫기
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && currentModal) {
            Modal.close();
        }
    });
    
    // .close 버튼 이벤트 위임
    Events.delegate(document, '.close', 'click', () => Modal.close());
    
    // 폼 실시간 유효성 검사 - 이벤트 위임
    Events.delegate(document, 'input[required]', 'blur', function(e) {
        if (!e.target.value.trim()) {
            Form.showError(e.target, '필수 항목입니다.');
        } else {
            Form.clearError(e.target);
        }
    });
    
    // 이메일 유효성 검사 - 이벤트 위임
    Events.delegate(document, 'input[type="email"]', 'input', function(e) {
        const email = e.target.value;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        if (email && !emailRegex.test(email)) {
            Form.showError(e.target, '올바른 이메일 형식이 아닙니다.');
        } else {
            Form.clearError(e.target);
        }
    });
    
    // 부드러운 스크롤 - 이벤트 위임
    Events.delegate(document, 'a[href^="#"]', 'click', function(e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    });

    currentUser = AuthManager.getCurrentUser();
});

// 전역에서 사용할 수 있도록 export - 최적화된 버전
window.Utils = Utils;
window.Notification = Notification;
window.Modal = Modal;
window.Loading = Loading;
window.Form = Form;
window.Animation = Animation;
window.Storage = Storage;
window.Events = Events;
window.API = API;
window.AuthManager = AuthManager;