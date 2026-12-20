import { initializeApp } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js";
import { getDatabase, ref, onValue, set, update, runTransaction } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-database.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-app-check.js";
import { getAuth, GoogleAuthProvider, signInWithCredential, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js";

// ★ Firebaseは後で新規プロジェクトを作成して差し替えます（空のままなら自動でローカル保存モードで動きます）
const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCUqqpgUhFxGtRDdmSSRPI58BP25v9VZVY",
    authDomain: "travelgourmet-bbs.firebaseapp.com",
    databaseURL: "https://travelgourmet-bbs-default-rtdb.firebaseio.com",
    projectId: "travelgourmet-bbs",
    storageBucket: "travelgourmet-bbs.firebasestorage.app",
    messagingSenderId: "657971136124",
    appId: "1:657971136124:web:25837cf8e532c3da592bf9",
    measurementId: "G-XRWT4GE3ZM"
};


const RECAPTCHA_ENTERPRISE_SITE_KEY = "6LfTZUwuAAAAAG5IlluJdHbOwuGdqdhaMO2t2Fvt";

const ADMIN_EMAILS = [
    "gakuinyarou@gmail.com"
];

let auth = null;
let isAdminMode = false;

const PER_PAGE = 10;
const MAX_NAME_LEN = 40;
const MAX_SPOT_NAME_LEN = 80;
const MAX_COMMENT_LEN = 2000;
const MAX_IMAGE_DATA_URL_LEN = 5800000;
const MAX_OSHI_BADGES = 2; // 特徴・おすすめバッジ（最大2つ）
const POST_COOLDOWN_SEC = 10;
const REPORT_HIDE_THRESHOLD = 3;

const TRENDING_WINDOWS = [
    { hours: 24, label: '24時間' },
    { hours: 168, label: '7日間' },
    { hours: 720, label: '30日間' }
];

const LOCAL_STORAGE_KEY = 'travel_gourmet_bbs_posts_v1';
const THEME_STORAGE_KEY = 'travel_gourmet_bbs_theme_v1';
const PROFILE_STORAGE_KEY = 'travel_gourmet_bbs_user_profile_v1';
const DRAFT_STORAGE_KEY = 'travel_gourmet_bbs_draft_v1';
const LIKED_IDS_STORAGE_KEY = 'travel_gourmet_bbs_liked_ids_v1';
const LIKED_KEYS_STORAGE_KEY = 'travel_gourmet_bbs_liked_keys_v1';
const VOTED_POLLS_STORAGE_KEY = 'travel_gourmet_bbs_voted_polls_v1';
const REPORTED_IDS_STORAGE_KEY = 'travel_gourmet_bbs_reported_ids_v1';
const LAST_SEEN_ID_STORAGE_KEY = 'travel_gourmet_bbs_last_seen_id_v1';
const DARK_MODE_STORAGE_KEY = 'travel_gourmet_bbs_dark_mode_v1';
const COOLDOWN_STORAGE_KEY = 'travel_gourmet_bbs_last_post_ts_v1';
const BOOKMARK_KEYS_STORAGE_KEY = 'travel_gourmet_bbs_bookmark_keys_v1';
const BOOKMARK_IDS_STORAGE_KEY = 'travel_gourmet_bbs_bookmark_ids_v1';

const CATEGORIES = {
    all: '全国',
    hokkaido_tohoku: '北海道・東北',
    kanto: '関東',
    chubu: '中部・東海',
    kansai: '関西',
    chugoku_shikoku: '中国・四国',
    kyushu_okinawa: '九州・沖縄',
    other: '全国チェーン・その他'
};

const PRESET_TAGS = [
    'ランチ', 'ディナー', 'カフェ・スイーツ', 'ラーメン・麺類', '居酒屋・バー',
    'ご当地グルメ', '観光地・絶景', '穴場スポット', '宿・温泉', '食べ歩き',
    '聖地巡礼', 'ひとり旅OK', 'デート向け', 'コスパ最高'
];

const TOPIC_GACHA_ITEMS = [
    { text: '最近食べて「これはまた絶対行く！」と思ったお店・料理は？', tag: 'ランチ' },
    { text: '地元や旅行先で発見した、とっておきの穴場カフェ・スイーツ！', tag: 'カフェ・スイーツ' },
    { text: '今まで行った観光地で一番景色が感動したスポットは？', tag: '観光地・絶景' },
    { text: '安くてうまい！コスパ最強のおすすめグルメを教えて！', tag: 'コスパ最高' },
    { text: '旅行に行ったら必ず食べるご当地名物・B級グルメといえば？', tag: 'ご当地グルメ' },
    { text: 'ひとりでも入りやすくて居心地のいいお店を紹介しよう！', tag: 'ひとり旅OK' },
    { text: '夜に行くと最高な雰囲気のディナー・居酒屋・バーは？', tag: 'ディナー' },
    { text: '何度もリピートしている推しラーメン・麺類の名店！', tag: 'ラーメン・麺類' },
    { text: '泊まってよかったホテル・旅館・おすすめ温泉スポット！', tag: '宿・温泉' },
    { text: '食べ歩きが楽しすぎる商店街や観光エリアを語ろう！', tag: '食べ歩き' }
];
let latestGachaTopic = null;
let recentGachaIndices = [];

const GROUP_THEMES = {
    group_cafe: { name: 'カフェ・オレンジ', shortName: 'カフェ', bg: '#8d5524', color: '#ffffff' }, // より落ち着いたブラウン系
    group_ocean: { name: '海・空ブルー', shortName: '海・空', bg: '#0984e3', color: '#ffffff' },
    group_matcha: { name: '抹茶グリーン', shortName: '抹茶', bg: '#27ae60', color: '#ffffff' },
    group_sunset: { name: '夕焼けレッド', shortName: '夕焼け', bg: '#d63031', color: '#ffffff' }  // ハッキリした赤系
};


const MEMBERS = {
    none: { name: '指定なし', bg: '#eeeeee', color: '#333333', group: 'all', badgeLabel: '指定なし' },
    station_near: { name: '駅近・アクセス◎', bg: '#3498db', color: '#ffffff', group: 'access', badgeLabel: '駅近' },
    hidden_gem: { name: '穴場スポット', bg: '#8e44ad', color: '#ffffff', group: 'mood', badgeLabel: '穴場' },
    cospa: { name: 'コスパ最強', bg: '#27ae60', color: '#ffffff', group: 'price', badgeLabel: 'コスパ◎' },
    scenic: { name: '絶景・写真映え', bg: '#e67e22', color: '#ffffff', group: 'mood', badgeLabel: '絶景' },
    repeat: { name: 'リピート確定', bg: '#e74c3c', color: '#ffffff', group: 'rating', badgeLabel: 'リピ確定' },
    solo_ok: { name: 'ひとりでもOK', bg: '#16a085', color: '#ffffff', group: 'mood', badgeLabel: 'ひとりOK' },
    date_spot: { name: 'デートにおすすめ', bg: '#fd79a8', color: '#ffffff', group: 'mood', badgeLabel: 'デート' },
    queue_warning: { name: '行列・人気店', bg: '#d35400', color: '#ffffff', group: 'info', badgeLabel: '行列店' },
    reservation: { name: '予約推奨', bg: '#2c3e50', color: '#ffffff', group: 'info', badgeLabel: '予約推奨' }
};

const NG_WORDS = [
    '死ね', 'しね', '殺す', 'ころす', '消えろ', 'キモい', 'きもい', 'バカすぎ', '馬鹿すぎ', 'アホすぎ',
    'クズすぎ', 'ゴミすぎ', 'カスすぎ', 'LINE追加', '副業紹介', '稼げる副業', '投資詐欺', 'オンラインカジノ'
];

const SAFE_WORDS = [
    'グルメ', '観光地', 'カフェ', 'スイーツ', 'ラーメン', 'ホテル', '温泉', 'ドライブスルー', 'バカンス', 'シネマ'
];

function normalizeForNgCheck(str) {
    return String(str ?? '').normalize('NFKC').toLowerCase().replace(/[\s\u3000・。、．,.!！?？\-_―ー~～]+/g, '');
}

const NORMALIZED_SAFE_WORDS = [...new Set([
    ...SAFE_WORDS,
    ...Object.values(MEMBERS).map(m => m.name)
].map(w => normalizeForNgCheck(w)).filter(Boolean))].sort((a, b) => b.length - a.length);

function findMatchedNgWord(...texts) {
    let combined = texts.map(t => normalizeForNgCheck(t)).join('\n');
    for (const normSafe of NORMALIZED_SAFE_WORDS) {
        if (combined.includes(normSafe)) combined = combined.split(normSafe).join('□');
    }
    for (const word of NG_WORDS) {
        const normWord = normalizeForNgCheck(word);
        if (normWord && combined.includes(normWord)) return word;
    }
    return null;
}

function loadIdSet(storageKey) {
    try {
        const raw = localStorage.getItem(storageKey);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(Number) : []);
    } catch (e) { return new Set(); }
}

function saveIdSet(storageKey, setObj) {
    try { localStorage.setItem(storageKey, JSON.stringify([...setObj])); } catch (e) {}
}

function loadStringSet(storageKey) {
    try {
        const raw = localStorage.getItem(storageKey);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (e) { return new Set(); }
}

function saveStringSet(storageKey, setObj) {
    try { localStorage.setItem(storageKey, JSON.stringify([...setObj])); } catch (e) {}
}

function loadVotedPollsMap() {
    try {
        const raw = localStorage.getItem(VOTED_POLLS_STORAGE_KEY);
        const obj = raw ? JSON.parse(raw) : {};
        return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) { return {}; }
}

function saveVotedPollsMap(mapObj) {
    try { localStorage.setItem(VOTED_POLLS_STORAGE_KEY, JSON.stringify(mapObj)); } catch (e) {}
}

let likedKeysSet = loadStringSet(LIKED_KEYS_STORAGE_KEY);
let bookmarkKeysSet = loadStringSet(BOOKMARK_KEYS_STORAGE_KEY);
let votedPollsMap = loadVotedPollsMap();

function getPostUniqueKey(post) {
    if (!post) return '';
    const baseDate = String(post.date || '').replace(/\s*\(編集済\)\s*$/, '').trim();
    const author = String(post.name || '').trim();
    const headComment = String(post.comment || '').trim().slice(0, 40);
    return `${baseDate}::${author}::${headComment}`;
}

function isPostLiked(post) {
    if (!post) return false;
    const key = getPostUniqueKey(post);
    return (key && likedKeysSet.has(key)) || state.likedIds.has(Number(post.id));
}

function isPostBookmarked(post) {
    if (!post) return false;
    const key = getPostUniqueKey(post);
    return (key && bookmarkKeysSet.has(key)) || state.bookmarkedIds.has(Number(post.id));
}

function toggleBookmark(id) {
    const numId = Number(id);
    if (!Number.isFinite(numId)) return;
    const target = postsCache.find(p => Number(p.id) === numId);
    const uniqueKey = target ? getPostUniqueKey(target) : '';
    const alreadySaved = target ? isPostBookmarked(target) : state.bookmarkedIds.has(numId);

    if (alreadySaved) {
        state.bookmarkedIds.delete(numId);
        if (uniqueKey) bookmarkKeysSet.delete(uniqueKey);
        showMessage(`🔖 投稿 No.${numId} のブックマークを解除しました。`);
    } else {
        state.bookmarkedIds.add(numId);
        if (uniqueKey) bookmarkKeysSet.add(uniqueKey);
        showMessage(`🔖 投稿 No.${numId} をブックマークに保存しました！`);
    }
    saveIdSet(BOOKMARK_IDS_STORAGE_KEY, state.bookmarkedIds);
    saveStringSet(BOOKMARK_KEYS_STORAGE_KEY, bookmarkKeysSet);
    render();
}

function loadLastSeenId() {
    try { return Number(localStorage.getItem(LAST_SEEN_ID_STORAGE_KEY) || 0); } catch (e) { return 0; }
}

function saveLastSeenId(maxId) {
    try { localStorage.setItem(LAST_SEEN_ID_STORAGE_KEY, String(Math.max(0, Number(maxId) || 0))); } catch (e) {}
}

let db = null;
let useFirebase = false;
let postsCache = [];
let cooldownTimerId = null;
let initialLastSeenId = loadLastSeenId();
let hasRecordedInitialSeen = false;

let state = {
    cat: 'all',
    sortBy: 'newest',
    trendingHours: 168,
    q: '',
    oshi: 'all',
    tag: 'all',
    hideSpoiler: false,
    onlyImage: false,
    showStats: false,
    page: 1,
    selectedImageDataUrl: null,
    selectedOshis: [],
    selectedTags: [],
    likedIds: loadIdSet(LIKED_IDS_STORAGE_KEY),
    bookmarkedIds: loadIdSet(BOOKMARK_IDS_STORAGE_KEY),
    reportedIds: loadIdSet(REPORTED_IDS_STORAGE_KEY),
    expandedReplyIds: new Set()
};

function sanitizeHttpUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    } catch (e) {}
    return '';
}

function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightText(text, query) {
    const escaped = escapeHtml(text);
    const trimmed = String(query || '').trim();
    if (!trimmed) return escaped;
    const tokens = [...new Set(trimmed.split(/\s+/).filter(Boolean))].sort((a, b) => b.length - a.length);
    if (tokens.length === 0) return escaped;
    const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
    return escaped.replace(pattern, '<mark class="search-hl">$1</mark>');
}

function linkifyAndHighlight(plainText, query) {
    const urlRegex = /(https?:\/\/[^\s<>"']+)/g;
    const segments = String(plainText ?? '').split(urlRegex);
    return segments.map(seg => {
        if (/^https?:\/\//.test(seg)) {
            const safeHref = sanitizeHttpUrl(seg);
            if (safeHref) {
                return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="auto-link">${escapeHtml(seg)}</a>`;
            }
        }
        return highlightText(seg, query);
    }).join('');
}

function parsePostDateMs(dateStr) {
    if (!dateStr) return 0;
    const clean = String(dateStr).replace(/\s*\(編集済\)\s*$/, '').trim();
    const m = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
    if (!m) return 0;
    return new Date(
        Number(m[1]),
        Number(m[2]) - 1,
        Number(m[3]),
        Number(m[4]),
        Number(m[5]),
        Number(m[6] || 0)
    ).getTime();
}

function calcTrendingScore(post, repliesMap, windowHours = 168, nowMs = Date.now()) {
    const likes = Math.max(0, Number(post.likes) || 0);
    const replyCount = (repliesMap.get(Number(post.id)) || []).length;
    const pollVotes = (post.poll && Array.isArray(post.poll.options))
        ? post.poll.options.reduce((sum, opt) => sum + (Number(opt.votes) || 0), 0)
        : 0;

    const rawEngagement = (likes * 2) + (replyCount * 3) + pollVotes;
    if (rawEngagement <= 0) return 0;

    const postedMs = parsePostDateMs(post.date);
    if (!postedMs) return rawEngagement;

    const ageHours = Math.max(0, (nowMs - postedMs) / (1000 * 60 * 60));
    if (ageHours > windowHours) return 0;

    const recencyFactor = 1 + Math.max(0, (windowHours - ageHours) / windowHours) * 0.5;
    return rawEngagement * recencyFactor;
}

function selectTrendingWindow(hours) {
    const numHours = Number(hours);
    if (!TRENDING_WINDOWS.some(w => w.hours === numHours)) return;
    state.trendingHours = numHours;
    if (state.sortBy === 'trending') state.page = 1;
    render();
}

function buildPostShareUrl(postId) {
    const url = new URL(location.href);
    url.hash = `post-${postId}`;
    return url.toString();
}

async function copyPostLink(postId) {
    const shareUrl = buildPostShareUrl(postId);
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(shareUrl);
        } else {
            const tmp = document.createElement('textarea');
            tmp.value = shareUrl;
            document.body.appendChild(tmp);
            tmp.select();
            document.execCommand('copy');
            document.body.removeChild(tmp);
        }
        showMessage(`🔗 投稿 No.${postId} のリンクをコピーしました！`);
    } catch (e) {
        showMessage(`🔗 投稿 No.${postId} のURL：${shareUrl}`);
    }
}

function buildXShareUrl(post) {
    const shareUrl = buildPostShareUrl(post.id);
    const spotPrefix = post.spot_name ? `「${post.spot_name}」` : '';
    const preview = String(post.comment || '').replace(/\s+/g, ' ').trim().slice(0, 65);
    const suffix = String(post.comment || '').trim().length > 65 ? '…' : '';
    const text = `【旅とグルメ掲示板】No.${post.id} ${spotPrefix}${preview}${suffix} #旅とグルメ`;
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
}

function toggleGuideBox(boxId, iconId, openLabel, closedLabel, btnId) {
    const box = document.getElementById(boxId);
    const icon = document.getElementById(iconId);
    const btn = document.getElementById(btnId);
    if (!box || !icon || !btn) return;
    const nextOpen = box.style.display === 'none';
    box.style.display = nextOpen ? 'block' : 'none';
    icon.textContent = nextOpen ? '▲' : '▼';
    btn.firstElementChild.textContent = nextOpen ? openLabel : closedLabel;
}

function drawTopicGacha() {
    const candidateIndices = TOPIC_GACHA_ITEMS.map((_, i) => i).filter(i => !recentGachaIndices.includes(i));
    const pool = candidateIndices.length > 0 ? candidateIndices : TOPIC_GACHA_ITEMS.map((_, i) => i);
    const chosenIdx = pool[Math.floor(Math.random() * pool.length)];

    recentGachaIndices.push(chosenIdx);
    if (recentGachaIndices.length > 4) recentGachaIndices.shift();

    const picked = TOPIC_GACHA_ITEMS[chosenIdx];
    latestGachaTopic = picked;
    const resEl = document.getElementById('topic_gacha_result');
    const applyBtn = document.getElementById('apply_topic_gacha_btn');
    resEl.innerHTML = `<span class="badge">#${escapeHtml(picked.tag)}</span> <strong>${escapeHtml(picked.text)}</strong>`;
    applyBtn.style.display = 'inline-block';
}

function applyTopicGachaToForm() {
    if (!latestGachaTopic) return;
    setPostFormOpen(true);
    if (PRESET_TAGS.includes(latestGachaTopic.tag) && !state.selectedTags.includes(latestGachaTopic.tag)) {
        state.selectedTags.push(latestGachaTopic.tag);
        renderPresetTagChips();
    }
    const commentEl = document.getElementById('comment_input');
    const prefix = `【${latestGachaTopic.text}】\n`;
    if (!commentEl.value.includes(latestGachaTopic.text)) {
        commentEl.value = prefix + commentEl.value;
    }
    commentEl.focus();
    saveDraft();
    document.getElementById('post_form_wrapper').scrollIntoView({ behavior: 'smooth', block: 'start' });
    showMessage('🎲 お題ガチャの内容とタグを投稿フォームに反映しました！');
}

function toggleStatsSection() {
    state.showStats = !state.showStats;
    const sec = document.getElementById('stats_section');
    const btn = document.getElementById('toggle_stats_btn');
    const icon = document.getElementById('toggle_stats_icon');
    sec.style.display = state.showStats ? 'block' : 'none';
    if (btn && btn.firstElementChild) {
        btn.firstElementChild.textContent = state.showStats ? '📊 投稿集計を隠す' : '📊 投稿集計を表示';
    }
    if (icon) icon.textContent = state.showStats ? '▲' : '▼';
    if (state.showStats) renderStats();
}

function renderStats() {
    const grid = document.getElementById('stats_grid');
    if (!grid) return;
    const totalPosts = postsCache.length;
    const totalLikes = postsCache.reduce((sum, p) => sum + (Number(p.likes) || 0), 0);
    const catCounts = new Map();
    const oshiCounts = new Map();
    const tagCounts = new Map();

    for (const p of postsCache) {
        const catKey = p.category || 'other';
        catCounts.set(catKey, (catCounts.get(catKey) || 0) + 1);
        for (const ok of getPostOshiKeys(p)) oshiCounts.set(ok, (oshiCounts.get(ok) || 0) + 1);
        for (const tg of getPostTags(p)) tagCounts.set(tg, (tagCounts.get(tg) || 0) + 1);
    }

    const topCats = [...catCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([k, cnt]) => ({ label: CATEGORIES[k] || 'その他', count: cnt }));
    const topOshis = [...oshiCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([k, cnt]) => ({ label: MEMBERS[k] ? getOshiBadgeText(MEMBERS[k]) : k, count: cnt }));
    const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
        .map(([tg, cnt]) => ({ label: `#${tg}`, count: cnt }));

    const renderBars = (items) => {
        if (items.length === 0) return '<div style="color:var(--text-sub);font-size:0.84em;">集計データはまだありません。</div>';
        const maxVal = Math.max(...items.map(i => i.count), 1);
        return items.map(item => {
            const pct = Math.round((item.count / maxVal) * 100);
            return `
                <div class="stats-bar-row">
                    <div class="stats-bar-label"><span>${escapeHtml(item.label)}</span><strong>${item.count}件</strong></div>
                    <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${pct}%;"></div></div>
                </div>
            `;
        }).join('');
    };

    grid.innerHTML = `
        <div class="stats-panel">
            <h4>📌 全体サマリー</h4>
            <div style="line-height:1.8;">
                <div>総投稿数：<strong>${totalPosts}</strong> 件</div>
                <div>総「行きたい！」数：<strong>${totalLikes}</strong> 件</div>
                <div>画像付き投稿：<strong>${postsCache.filter(p => Boolean(p.image)).length}</strong> 件</div>
            </div>
        </div>
        <div class="stats-panel"><h4>🗺️ エリア別 TOP5</h4>${renderBars(topCats)}</div>
        <div class="stats-panel"><h4>✨ 特徴バッジ別 TOP5</h4>${renderBars(topOshis)}</div>
        <div class="stats-panel"><h4>🏷️ 話題タグ別 TOP5</h4>${renderBars(topTags)}</div>
    `;
}

function syncEditingTargetWithPosts() {
    const editInput = document.getElementById('edit_target_id');
    if (!editInput || !editInput.value) return;
    const currentId = Number(editInput.value);
    const originalDate = editInput.dataset.originalDate || '';
    const formTitleEl = document.getElementById('form_title');
    const isAdminEdit = formTitleEl && formTitleEl.textContent.includes('管理者編集中');

    let matched = postsCache.find(p => Number(p.id) === currentId);
    if (!matched || (originalDate && matched.date !== originalDate)) {
        matched = postsCache.find(p => originalDate && p.date === originalDate);
    }
    if (!matched) {
        resetForm();
        showMessage('⚠️ 編集中の投稿が削除されたため、編集モードを解除しました。', true);
        return;
    }
    if (Number(matched.id) !== currentId) {
        editInput.value = matched.id;
        if (formTitleEl) {
            formTitleEl.textContent = isAdminEdit
                ? `🛡️ 投稿 No.${matched.id} を管理者編集中`
                : `✏️ 投稿 No.${matched.id} を編集中`;
        }
        showMessage(`🔄 番号振り直しにより編集対象を No.${matched.id} に自動追従しました。`);
    }
}

function isCurrentlyEditingAnyPost() {
    return Boolean(document.getElementById('edit_target_id')?.value);
}

function syncAdminModeUI(userEmail = '') {
    const btn = document.getElementById('admin_mode_btn');
    const statusBar = document.getElementById('admin_status_bar');
    const accountInfo = document.getElementById('admin_account_info');

    if (btn) {
        btn.classList.toggle('admin-active', isAdminMode);
        btn.textContent = isAdminMode ? '🛡️ 管理者モード：ON' : '🛡️ 管理者ログイン';
    }
    if (statusBar && accountInfo) {
        if (isAdminMode) {
            accountInfo.textContent = `🛡️ 管理者ログイン中（${userEmail}）`;
            statusBar.style.display = 'block';
        } else {
            statusBar.style.display = 'none';
        }
    }
}

const GOOGLE_WEB_CLIENT_ID = "657971136124-8l2totvmthchhkmfh90k67etcsaut8fe.apps.googleusercontent.com";
let isGsiInitialized = false;

async function handleAdminGoogleLogin() {
    if (!auth) {
        showMessage('現在ローカル保存モードで動作中です。Firebase連携後に管理者ログインが使えるようになります。', true);
        return;
    }
    if (isAdminMode) {
        await handleAdminLogout();
        return;
    }
    if (!window.google || !google.accounts || !google.accounts.id) {
        showMessage('Google認証スクリプトの読み込み中です。数秒後にもう一度お試しください。', true);
        return;
    }

    if (!isGsiInitialized) {
        google.accounts.id.initialize({
            client_id: GOOGLE_WEB_CLIENT_ID,
            use_fedcm_for_prompt: true,
            callback: async (response) => {
                try {
                    const credential = GoogleAuthProvider.credential(response.credential);
                    const result = await signInWithCredential(auth, credential);
                    const email = result.user?.email || '';
                    if (ADMIN_EMAILS.includes(email)) {
                        isAdminMode = true;
                        syncAdminModeUI(email);
                        render();
                        showMessage(`🛡️ 管理者アカウント（${email}）で認証しました。`);
                    } else {
                        await signOut(auth);
                        isAdminMode = false;
                        syncAdminModeUI();
                        showMessage(`⚠️ このGoogleアカウント（${email}）には管理者権限がありません。`, true);
                    }
                } catch (err) {
                    console.error('Credential login error:', err);
                    showMessage('Google認証の検証に失敗しました。', true);
                }
            }
        });
        isGsiInitialized = true;
    }

    google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            let hiddenBtnWrap = document.getElementById('gsi_fallback_wrap');
            if (!hiddenBtnWrap) {
                hiddenBtnWrap = document.createElement('div');
                hiddenBtnWrap.id = 'gsi_fallback_wrap';
                hiddenBtnWrap.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;';
                document.body.appendChild(hiddenBtnWrap);
            }
            hiddenBtnWrap.innerHTML = '';
            google.accounts.id.renderButton(hiddenBtnWrap, { theme: 'outline', size: 'large' });
            const innerBtn = hiddenBtnWrap.querySelector('div[role="button"], button');
            if (innerBtn) innerBtn.click();
        }
    });
}

async function handleAdminLogout() {
    if (!auth) return;
    try {
        await signOut(auth);
        isAdminMode = false;
        syncAdminModeUI();
        render();
        showMessage('🛡️ 管理者モードからログアウトしました。');
    } catch (err) {
        console.error(err);
    }
}

async function resetReportsById(postId) {
    const numId = Number(postId);
    if (!isAdminMode) {
        showMessage('通報リセットには管理者ログインが必要です。', true);
        return;
    }
    const target = postsCache.find(p => Number(p.id) === numId);
    if (!target) {
        showMessage('指定された投稿番号が見つかりません。', true);
        return;
    }
    try {
        if (useFirebase) {
            await update(ref(db, `bbs_posts/${numId}`), { reports: 0 });
        } else {
            target.reports = 0;
            saveLocalPosts(postsCache);
            render();
        }
        showMessage(`🛡️ 投稿 No.${numId} の通報カウントを 0 にリセットしました。`);
    } catch (err) {
        console.error(err);
        showMessage('通報リセット中にエラーが発生しました。', true);
    }
}

async function removeAndReindexPosts(deleteId) {
    const numId = Number(deleteId);
    const remaining = postsCache.filter(p => Number(p.id) !== numId).sort((a, b) => Number(a.id) - Number(b.id));
    const idMap = new Map();
    remaining.forEach((post, index) => idMap.set(Number(post.id), index + 1));

    const newPostsMap = {};
    const reindexedPosts = remaining.map((post, index) => {
        const newId = index + 1;
        let nextReplyTo = null;
        if (post.reply_to != null && post.reply_to !== '') {
            const mappedParent = idMap.get(Number(post.reply_to));
            nextReplyTo = mappedParent ?? null;
        }
        const updatedPost = {
            ...post,
            id: newId,
            reply_to: nextReplyTo,
            likes: Math.max(0, Number(post.likes) || 0),
            reports: Math.max(0, Number(post.reports) || 0),
            pinned: Boolean(post.pinned),
            is_spoiler: Boolean(post.is_spoiler),
            spoiler_label: String(post.spoiler_label || '').slice(0, 100),
            image: post.image && String(post.image).length <= MAX_IMAGE_DATA_URL_LEN ? post.image : null
        };
        newPostsMap[newId] = updatedPost;
        return updatedPost;
    });

    const newMaxId = reindexedPosts.length;
    const remapSet = (oldSet) => {
        const nextSet = new Set();
        for (const oldId of oldSet) if (idMap.has(Number(oldId))) nextSet.add(idMap.get(Number(oldId)));
        return nextSet;
    };
    state.likedIds = remapSet(state.likedIds);
    state.bookmarkedIds = remapSet(state.bookmarkedIds);
    state.reportedIds = remapSet(state.reportedIds);
    state.expandedReplyIds = remapSet(state.expandedReplyIds);
    saveIdSet(LIKED_IDS_STORAGE_KEY, state.likedIds);
    saveIdSet(BOOKMARK_IDS_STORAGE_KEY, state.bookmarkedIds);
    saveStringSet(LIKED_KEYS_STORAGE_KEY, likedKeysSet);
    saveStringSet(BOOKMARK_KEYS_STORAGE_KEY, bookmarkKeysSet);
    saveIdSet(REPORTED_IDS_STORAGE_KEY, state.reportedIds);

    if (initialLastSeenId > newMaxId) {
        initialLastSeenId = newMaxId;
        saveLastSeenId(newMaxId);
    }

    if (useFirebase) {
        await set(ref(db, 'bbs_posts'), newMaxId > 0 ? newPostsMap : null);
        await set(ref(db, 'bbs_meta/last_id'), newMaxId);
    } else {
        postsCache = reindexedPosts;
        saveLocalPosts(postsCache);
        handlePostsLoaded();
    }
}

async function togglePinById(pinId) {
    const numId = Number(pinId);
    if (!isAdminMode) {
        showMessage('ピン留め操作には管理者ログインが必要です。', true);
        return;
    }
    const target = postsCache.find(p => Number(p.id) === numId);
    if (!target) {
        showMessage('指定された投稿番号が見つかりません。', true);
        return;
    }
    const nextPinned = !Boolean(target.pinned);
    try {
        if (useFirebase) await update(ref(db, `bbs_posts/${numId}`), { pinned: nextPinned });
        else { target.pinned = nextPinned; saveLocalPosts(postsCache); render(); }
        showMessage(nextPinned ? `📌 投稿 No.${numId} を最上部にピン留めしました！` : `📌 投稿 No.${numId} のピン留めを解除しました。`);
    } catch (err) {
        console.error(err);
        showMessage('ピン留め更新中にエラーが発生しました。', true);
    }
}

function populateEditForm(target, isAdminEdit) {
    const editInput = document.getElementById('edit_target_id');
    editInput.value = target.id;
    editInput.dataset.originalDate = target.date || '';

    document.getElementById('form_title').textContent = isAdminEdit ? `🛡️ 投稿 No.${target.id} を管理者編集中` : `✏️ 投稿 No.${target.id} を編集中`;
    document.getElementById('cancel_edit_btn').style.display = 'inline-block';

    document.getElementById('category_select').value = target.category || 'other';
    state.selectedOshis = getPostOshiKeys(target);
    state.selectedTags = getPostTags(target);
    renderSelectedOshiChips();
    renderPresetTagChips();

    document.getElementById('name_input').value = target.name || '';
    const spotEl = document.getElementById('spot_name_input');
    if (spotEl) spotEl.value = target.spot_name || '';
    document.getElementById('reply_to_input').value = target.reply_to || '';
    document.getElementById('comment_input').value = target.comment || '';

    const hasSong = Boolean(target.song && target.song.url);
    document.getElementById('enable_song_cb').checked = hasSong;
    document.getElementById('song_title_input').value = hasSong ? (target.song.title || '') : '';
    document.getElementById('song_url_input').value = hasSong ? (target.song.url || '') : '';
    toggleSubFeatureBox('enable_song_cb', 'song_fields_box');

    const hasPoll = Boolean(target.poll && target.poll.question && Array.isArray(target.poll.options));
    document.getElementById('enable_poll_cb').checked = hasPoll;
    document.getElementById('poll_question_input').value = hasPoll ? target.poll.question : '';
    for (let i = 1; i <= 4; i++) {
        document.getElementById(`poll_opt_${i}`).value = hasPoll && target.poll.options[i - 1] ? target.poll.options[i - 1].label : '';
    }
    toggleSubFeatureBox('enable_poll_cb', 'poll_fields_box');

    document.getElementById('is_spoiler_cb').checked = Boolean(target.is_spoiler);
    document.getElementById('spoiler_label_input').value = target.spoiler_label || '';
    toggleSubFeatureBox('is_spoiler_cb', 'spoiler_label_box');

    document.getElementById('pass_input').value = '';
    document.getElementById('pass_input').placeholder = '新しいパスワード（変更しない場合は空欄）';
    document.getElementById('remove_image_cb').checked = false;
    clearSelectedImage();

    if (target.image) {
        document.getElementById('existing_image_img').src = target.image;
        document.getElementById('existing_image_wrap').style.display = 'block';
    } else {
        document.getElementById('existing_image_wrap').style.display = 'none';
    }

    updateCooldownUI();
    setPostFormOpen(true);
    document.getElementById('post_form_wrapper').scrollIntoView({ behavior: 'smooth', block: 'start' });

    const prefix = isAdminEdit ? '🛡️ 【管理者権限】' : '';
    showMessage(`${prefix}投稿番号 ${target.id} の編集モードです。上のフォームから内容を書き換えて送信してください。`);
}

function quickEditPostById(editId) {
    const numId = Number(editId);
    if (!isAdminMode) {
        showMessage('管理者編集には管理者Googleログインが必要です。', true);
        return;
    }
    const target = postsCache.find(p => Number(p.id) === numId);
    if (!target) { showMessage('指定された投稿番号が見つかりません。', true); return; }
    populateEditForm(target, true);
}

async function deletePostById(deleteId) {
    if (isCurrentlyEditingAnyPost()) {
        showMessage('⚠️ 投稿の編集中は削除操作を行えません。先に編集を完了またはキャンセルしてください。', true);
        return;
    }
    const numId = Number(deleteId);
    if (!isAdminMode) {
        showMessage('管理者削除には管理者Googleログインが必要です。', true);
        return;
    }
    const idx = postsCache.findIndex(p => Number(p.id) === numId);
    if (idx === -1) { showMessage('指定された投稿番号が見つかりません。', true); return; }
    if (!confirm(`🛡️ 【管理者権限】投稿 No.${numId} を削除し、番号を1から振り直しますか？`)) return;

    try {
        await removeAndReindexPosts(numId);
        showMessage(`🛡️ 【管理者権限】投稿番号 ${numId} を削除し、番号を振り直しました。`);
    } catch (err) {
        console.error(err);
        showMessage('削除中にエラーが発生しました。', true);
    }
}

function getOshiBadgeText(info) { return info.badgeLabel || info.name; }

function getPostOshiKeys(post) {
    let rawList = [];
    if (Array.isArray(post?.oshis)) rawList = post.oshis;
    else if (typeof post?.oshis === 'string' && post.oshis) rawList = post.oshis.split(',');
    else if (typeof post?.oshi === 'string' && post.oshi) rawList = [post.oshi];
    const uniqueValid = [];
    for (const key of rawList) {
        if (key && key !== 'none' && MEMBERS[key] && !uniqueValid.includes(key)) {
            uniqueValid.push(key);
            if (uniqueValid.length >= MAX_OSHI_BADGES) break;
        }
    }
    return uniqueValid;
}

function getPostTags(post) {
    if (Array.isArray(post?.tags)) return post.tags.filter(t => typeof t === 'string' && PRESET_TAGS.includes(t));
    return [];
}

function getBadgeStyleAttr(bgHex) {
    const textColor = getContrastTextColor(bgHex);
    const lum = getRelativeLuminance(bgHex);
    const borderRule = lum > 0.78 ? 'border:1px solid rgba(0,0,0,0.22);' : '';
    return `background-color:${bgHex};color:${textColor};${borderRule}`;
}

function buildOshiBadgesHtml(post) {
    const keys = getPostOshiKeys(post);
    if (keys.length === 0) return '';
    const badges = keys.map(k => {
        const info = MEMBERS[k];
        return `<button type="button" class="oshi-badge" style="${getBadgeStyleAttr(info.bg)}" data-filter-oshi="${escapeHtml(k)}" title="この特徴で絞り込む">✨ ${escapeHtml(getOshiBadgeText(info))}</button>`;
    }).join('');
    return `<span class="oshi-badges-group">${badges}</span>`;
}

function filterByOshiKey(oshiKey) {
    if (!oshiKey || !MEMBERS[oshiKey] || oshiKey === 'none') return;
    state.oshi = oshiKey;
    state.page = 1;
    const searchOshiSelect = document.getElementById('search_oshi_select');
    if (searchOshiSelect) {
        const exists = [...searchOshiSelect.options].some(opt => opt.value === oshiKey);
        if (exists) searchOshiSelect.value = oshiKey;
    }
    document.getElementById('list-top')?.scrollIntoView({ behavior: 'smooth' });
    render();
}

function buildPostTagsHtml(post) {
    const tags = getPostTags(post);
    if (tags.length === 0) return '';
    return `<div class="post-tags-row">${tags.map(t => `<span class="post-tag-pill" data-filter-tag="${escapeHtml(t)}">#${escapeHtml(t)}</span>`).join('')}</div>`;
}

function buildPostBorderStyle(post) {
    const keys = getPostOshiKeys(post);
    const isDark = document.body.classList.contains('dark-mode');
    if (keys.length >= 2) {
        const c1 = getReadableAccentColor(MEMBERS[keys[0]].bg, isDark);
        const c2 = getReadableAccentColor(MEMBERS[keys[1]].bg, isDark);
        return `border-image: linear-gradient(180deg, ${c1} 50%, ${c2} 50%) 1;`;
    }
    if (keys.length === 1) {
        const c1 = getReadableAccentColor(MEMBERS[keys[0]].bg, isDark);
        return `border-left-color:${c1};`;
    }
    return '';
}

function buildSongCardHtml(post) {
    if (!post?.song || !post.song.url) return '';
    const safeUrl = sanitizeHttpUrl(post.song.url);
    if (!safeUrl) return '';
    const title = post.song.title ? escapeHtml(post.song.title) : 'Googleマップ・公式サイト';
    return `
        <div class="song-link-card">
            <div>🗺️ <strong>${title}</strong></div>
            <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="song-link-btn">📍 地図・詳細を開く</a>
        </div>
    `;
}

function buildPollCardHtml(post) {
    if (!post?.poll || !post.poll.question || !Array.isArray(post.poll.options) || post.poll.options.length < 2) return '';
    const options = post.poll.options;
    const totalVotes = options.reduce((sum, opt) => sum + (Number(opt.votes) || 0), 0);
    const uniqueKey = getPostUniqueKey(post);
    const votedIdx = votedPollsMap[uniqueKey];
    const hasVoted = votedIdx !== undefined;

    const optionsHtml = options.map((opt, idx) => {
        const count = Number(opt.votes) || 0;
        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const isChosen = votedIdx === idx;
        return `
            <button type="button" class="poll-option-btn ${isChosen ? 'voted' : ''}" data-poll-post-id="${post.id}" data-poll-opt-idx="${idx}">
                <span class="poll-bar-bg" style="width:${pct}%;"></span>
                <span class="poll-option-content">
                    <span>${isChosen ? '✅ ' : ''}${escapeHtml(opt.label)}</span>
                    <span>${count}票 (${pct}%)</span>
                </span>
            </button>
        `;
    }).join('');

    return `
        <div class="poll-card">
            <div class="poll-question">🗳️ ${escapeHtml(post.poll.question)}</div>
            ${optionsHtml}
            <div class="poll-meta">合計 ${totalVotes} 票${hasVoted ? '（投票済み・再クリックで変更可）' : '（クリックで投票）'}</div>
        </div>
    `;
}

async function handlePollVote(postId, optIdx) {
    const numId = Number(postId);
    const target = postsCache.find(p => Number(p.id) === numId);
    if (!target || !target.poll || !Array.isArray(target.poll.options)) return;

    const uniqueKey = getPostUniqueKey(target);
    const prevIdx = votedPollsMap[uniqueKey];
    if (prevIdx === optIdx) return;

    votedPollsMap[uniqueKey] = optIdx;
    saveVotedPollsMap(votedPollsMap);

    target.poll.options.forEach((opt, i) => {
        if (i === prevIdx) opt.votes = Math.max(0, (Number(opt.votes) || 0) - 1);
        if (i === optIdx) opt.votes = (Number(opt.votes) || 0) + 1;
    });
    render();

    if (useFirebase) {
        try {
            const pollRef = ref(db, `bbs_posts/${numId}/poll`);
            await runTransaction(pollRef, (currentPoll) => {
                if (!currentPoll || !Array.isArray(currentPoll.options)) return currentPoll;
                if (prevIdx !== undefined && currentPoll.options[prevIdx]) {
                    currentPoll.options[prevIdx].votes = Math.max(0, (Number(currentPoll.options[prevIdx].votes) || 0) - 1);
                }
                if (currentPoll.options[optIdx]) {
                    currentPoll.options[optIdx].votes = (Number(currentPoll.options[optIdx].votes) || 0) + 1;
                }
                return currentPoll;
            });
        } catch (err) { console.error(err); }
    } else {
        saveLocalPosts(postsCache);
    }
}

function renderPresetTagChips() {
    const box = document.getElementById('preset_tag_chips');
    box.innerHTML = PRESET_TAGS.map(tag => {
        const active = state.selectedTags.includes(tag) ? 'selected' : '';
        return `<button type="button" class="tag-select-chip ${active}" data-toggle-tag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`;
    }).join('');
}

function togglePresetTag(tag) {
    if (!PRESET_TAGS.includes(tag)) return;
    state.selectedTags = state.selectedTags.includes(tag) ? state.selectedTags.filter(t => t !== tag) : [...state.selectedTags, tag];
    renderPresetTagChips();
    saveDraft();
}

function renderSelectedOshiChips() {
    const chipsBox = document.getElementById('selected_oshi_chips');
    const countLabel = document.getElementById('oshi_selection_count');
    const clearBtn = document.getElementById('clear_oshi_btn');
    const selectEl = document.getElementById('oshi_select');

    const count = state.selectedOshis.length;
    countLabel.textContent = `選択中：${count} / ${MAX_OSHI_BADGES} 個`;
    clearBtn.style.display = count > 0 ? 'inline-block' : 'none';
    selectEl.disabled = count >= MAX_OSHI_BADGES;

    if (count === 0) {
        chipsBox.innerHTML = '<span style="font-size:0.78em;color:var(--text-sub);">※ プルダウンから最大2つまで特徴バッジを追加できます（未選択でも投稿可）。</span>';
        return;
    }
    chipsBox.innerHTML = state.selectedOshis.map(key => {
        const info = MEMBERS[key];
        if (!info) return '';
        return `
            <span class="oshi-chip-item" style="${getBadgeStyleAttr(info.bg)}">
                <span>✨ ${escapeHtml(getOshiBadgeText(info))}</span>
                <button type="button" class="oshi-chip-remove" data-remove-oshi="${escapeHtml(key)}" title="このバッジを外す">×</button>
            </span>
        `;
    }).join('');
}

function handleOshiSelectChange(e) {
    const val = e.target.value;
    e.target.value = 'none';
    if (!val || val === 'none' || !MEMBERS[val]) return;
    if (state.selectedOshis.includes(val)) { showMessage('その特徴バッジはすでに選択されています。', true); return; }
    if (state.selectedOshis.length >= MAX_OSHI_BADGES) { showMessage(`特徴バッジは最大 ${MAX_OSHI_BADGES} つまで選べます。`, true); return; }
    state.selectedOshis.push(val);
    renderSelectedOshiChips();
    saveDraft();
}

function removeSelectedOshi(key) {
    state.selectedOshis = state.selectedOshis.filter(k => k !== key);
    renderSelectedOshiChips();
    saveDraft();
}

function clearSelectedOshis() {
    state.selectedOshis = [];
    renderSelectedOshiChips();
    saveDraft();
}

function toggleSubFeatureBox(cbId, boxId) {
    const cb = document.getElementById(cbId);
    const box = document.getElementById(boxId);
    if (cb && box) box.style.display = cb.checked ? 'block' : 'none';
}

function saveDraft() {
    if (isCurrentlyEditingAnyPost()) return;
    try {
        const draft = {
            category: document.getElementById('category_select').value,
            oshis: state.selectedOshis,
            tags: state.selectedTags,
            name: document.getElementById('name_input').value,
            spotName: document.getElementById('spot_name_input')?.value || '',
            replyTo: document.getElementById('reply_to_input').value,
            comment: document.getElementById('comment_input').value,
            enableSong: document.getElementById('enable_song_cb').checked,
            songTitle: document.getElementById('song_title_input').value,
            songUrl: document.getElementById('song_url_input').value,
            isSpoiler: document.getElementById('is_spoiler_cb').checked,
            spoilerLabel: document.getElementById('spoiler_label_input').value
        };
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
        const statusEl = document.getElementById('draft_status_text');
        if (statusEl) statusEl.textContent = '💾 下書き保存済み';
    } catch (e) {}
}

function clearDraft(alsoResetInputs = false) {
    try { localStorage.removeItem(DRAFT_STORAGE_KEY); } catch (e) {}
    if (alsoResetInputs) {
        const spotEl = document.getElementById('spot_name_input');
        if (spotEl) spotEl.value = '';
        document.getElementById('comment_input').value = '';
        document.getElementById('reply_to_input').value = '';
        document.getElementById('enable_song_cb').checked = false;
        document.getElementById('song_title_input').value = '';
        document.getElementById('song_url_input').value = '';
        toggleSubFeatureBox('enable_song_cb', 'song_fields_box');
        document.getElementById('enable_poll_cb').checked = false;
        document.getElementById('poll_question_input').value = '';
        for (let i = 1; i <= 4; i++) document.getElementById(`poll_opt_${i}`).value = '';
        toggleSubFeatureBox('enable_poll_cb', 'poll_fields_box');
        document.getElementById('is_spoiler_cb').checked = false;
        document.getElementById('spoiler_label_input').value = '';
        toggleSubFeatureBox('is_spoiler_cb', 'spoiler_label_box');
        state.selectedTags = [];
        renderPresetTagChips();
        clearSelectedImage();
        showMessage('下書きをクリアしました。');
    }
}

function restoreDraftOrProfile() {
    try {
        const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
        if (rawDraft) {
            const d = JSON.parse(rawDraft);
            if (d && (d.comment || d.spotName || d.replyTo || (d.tags && d.tags.length > 0) || d.spoilerLabel || d.songUrl)) {
                if (d.category && CATEGORIES[d.category] && d.category !== 'all') {
                    document.getElementById('category_select').value = d.category;
                }
                if (d.name) document.getElementById('name_input').value = String(d.name).slice(0, MAX_NAME_LEN);
                const spotEl = document.getElementById('spot_name_input');
                if (spotEl && d.spotName) spotEl.value = String(d.spotName).slice(0, MAX_SPOT_NAME_LEN);
                if (d.replyTo) document.getElementById('reply_to_input').value = d.replyTo;
                if (d.comment) document.getElementById('comment_input').value = String(d.comment).slice(0, MAX_COMMENT_LEN);
                if (Array.isArray(d.oshis)) state.selectedOshis = d.oshis.filter(k => MEMBERS[k] && k !== 'none').slice(0, MAX_OSHI_BADGES);
                if (Array.isArray(d.tags)) state.selectedTags = d.tags.filter(t => PRESET_TAGS.includes(t));
                document.getElementById('enable_song_cb').checked = Boolean(d.enableSong);
                document.getElementById('song_title_input').value = String(d.songTitle || '');
                document.getElementById('song_url_input').value = String(d.songUrl || '');
                toggleSubFeatureBox('enable_song_cb', 'song_fields_box');
                document.getElementById('is_spoiler_cb').checked = Boolean(d.isSpoiler);
                document.getElementById('spoiler_label_input').value = String(d.spoilerLabel || '').slice(0, 100);
                toggleSubFeatureBox('is_spoiler_cb', 'spoiler_label_box');
                renderSelectedOshiChips();
                renderPresetTagChips();
                document.getElementById('draft_status_text').textContent = '📝 前回の書きかけ下書きを復元しました';
                return;
            }
        }
    } catch (e) {}

    const prof = loadUserProfile();
    if (!prof) {
        state.selectedOshis = [];
        state.selectedTags = [];
        renderSelectedOshiChips();
        renderPresetTagChips();
        return;
    }
    if (prof.name) document.getElementById('name_input').value = String(prof.name).slice(0, MAX_NAME_LEN);
    if (prof.category && CATEGORIES[prof.category] && prof.category !== 'all') {
        document.getElementById('category_select').value = prof.category;
    }
    const savedList = Array.isArray(prof.oshis) ? prof.oshis : (prof.oshi ? [prof.oshi] : []);
    state.selectedOshis = savedList.filter(k => k && k !== 'none' && MEMBERS[k]).slice(0, MAX_OSHI_BADGES);
    state.selectedTags = [];
    renderSelectedOshiChips();
    renderPresetTagChips();
}

function saveUserProfile(name, category, oshis) {
    try {
        const list = Array.isArray(oshis) ? oshis.slice(0, MAX_OSHI_BADGES) : [];
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ name, category, oshis: list }));
    } catch (e) {}
}

function loadUserProfile() {
    try { const raw = localStorage.getItem(PROFILE_STORAGE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}

function applyDarkMode(isDark) {
    document.body.classList.toggle('dark-mode', isDark);
    const btn = document.getElementById('dark_mode_btn');
    if (btn) btn.textContent = isDark ? '☀️ ライト' : '🌙 ダーク';
}

function toggleDarkMode() {
    const next = !document.body.classList.contains('dark-mode');
    try { localStorage.setItem(DARK_MODE_STORAGE_KEY, next ? '1' : '0'); } catch (e) {}
    applyDarkMode(next);
    const currentTheme = document.getElementById('theme_oshi_select')?.value || 'default';
    applyOshiTheme(currentTheme);
    render();
}

function getRemainingCooldownSec() {
    try {
        const lastTs = Number(localStorage.getItem(COOLDOWN_STORAGE_KEY) || 0);
        if (!lastTs) return 0;
        const elapsedSec = (Date.now() - lastTs) / 1000;
        return Math.max(0, Math.ceil(POST_COOLDOWN_SEC - elapsedSec));
    } catch (e) { return 0; }
}

function recordPostTimestamp() {
    try { localStorage.setItem(COOLDOWN_STORAGE_KEY, String(Date.now())); } catch (e) {}
    startCooldownWatcher();
}

function updateCooldownUI() {
    const submitBtn = document.getElementById('submit_btn');
    const hintBox = document.getElementById('cooldown_hint');
    if (isCurrentlyEditingAnyPost()) {
        hintBox.style.display = 'none';
        submitBtn.disabled = false;
        submitBtn.textContent = '更新する';
        return;
    }
    const remain = getRemainingCooldownSec();
    if (remain > 0) {
        submitBtn.disabled = true;
        submitBtn.textContent = `投稿待機中 (残り ${remain}秒)`;
        hintBox.textContent = `⏳ 連投スパム防止のため、次の新規投稿まであと ${remain} 秒お待ちください。`;
        hintBox.style.display = 'block';
    } else {
        submitBtn.disabled = false;
        submitBtn.textContent = '投稿する';
        hintBox.style.display = 'none';
        if (cooldownTimerId) { clearInterval(cooldownTimerId); cooldownTimerId = null; }
    }
}

function startCooldownWatcher() {
    updateCooldownUI();
    if (cooldownTimerId) clearInterval(cooldownTimerId);
    if (getRemainingCooldownSec() > 0) cooldownTimerId = setInterval(updateCooldownUI, 500);
}

function updateSyncBadge(status, text) {
    const badge = document.getElementById('sync_status_badge');
    badge.className = 'sync-badge' + (status === 'offline' ? ' offline' : status === 'error' ? ' error' : '');
    badge.textContent = text;
}

function handlePostsLoaded() {
    const maxId = postsCache.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    if (!hasRecordedInitialSeen) {
        hasRecordedInitialSeen = true;
        if (initialLastSeenId === 0 && maxId > 0) {
            initialLastSeenId = maxId;
            saveLastSeenId(maxId);
        }
    }
    syncEditingTargetWithPosts();
    render();
}

function initFirebaseOrLocal() {
    const isConfigured = FIREBASE_CONFIG.apiKey &&
        !FIREBASE_CONFIG.apiKey.startsWith('YOUR_') &&
        FIREBASE_CONFIG.databaseURL &&
        !FIREBASE_CONFIG.databaseURL.includes('YOUR_PROJECT_ID');

    if (!isConfigured) {
        useFirebase = false;
        postsCache = loadLocalPosts();
        updateSyncBadge('offline', '💾 ローカル保存モード');
        handlePostsLoaded();
        return;
    }

    try {
        const app = initializeApp(FIREBASE_CONFIG);
        if (RECAPTCHA_ENTERPRISE_SITE_KEY && !RECAPTCHA_ENTERPRISE_SITE_KEY.startsWith('YOUR_')) {
            initializeAppCheck(app, {
                provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
                isTokenAutoRefreshEnabled: true
            });
        }
        auth = getAuth(app);
        onAuthStateChanged(auth, (user) => {
            const email = user?.email || '';
            if (user && ADMIN_EMAILS.includes(email)) {
                isAdminMode = true;
                syncAdminModeUI(email);
            } else {
                isAdminMode = false;
                syncAdminModeUI();
            }
            render();
        });

        db = getDatabase(app);
        useFirebase = true;

        const postsRef = ref(db, 'bbs_posts');
        onValue(postsRef, (snapshot) => {
            const val = snapshot.val();
            if (!val) postsCache = [];
            else if (Array.isArray(val)) postsCache = val.filter(Boolean);
            else postsCache = Object.values(val).filter(Boolean);
            updateSyncBadge('online', '🟢 リアルタイム同期中');
            handlePostsLoaded();
        }, (error) => {
            console.error('Firebase read error:', error);
            updateSyncBadge('error', '⚠️ 接続エラー');
        });
    } catch (err) {
        console.error('Firebase init error:', err);
        useFirebase = false;
        postsCache = loadLocalPosts();
        updateSyncBadge('error', '⚠️ Firebase初期化エラー');
        handlePostsLoaded();
    }
}

function loadLocalPosts() {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
}

function saveLocalPosts(posts) {
    try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(posts)); return true; }
    catch (e) { alert('ブラウザの保存容量上限に達しました。'); return false; }
}

async function getNextPostId() {
    if (!useFirebase) return postsCache.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
    const counterRef = ref(db, 'bbs_meta/last_id');
    const result = await runTransaction(counterRef, (current) => {
        const fallbackMax = postsCache.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0);
        const base = Math.max(Number(current) || 0, fallbackMax);
        return base + 1;
    });
    return result.snapshot.val();
}

function setPostFormOpen(isOpen) {
    const wrapper = document.getElementById('post_form_wrapper');
    const btn = document.getElementById('toggle_post_form_btn');
    const icon = document.getElementById('toggle_post_form_icon');
    const isEditing = isCurrentlyEditingAnyPost();
    if (isOpen) {
        wrapper.style.display = 'block';
        btn.firstElementChild.textContent = isEditing ? '✏️ 編集フォームを閉じる' : '📝 新規スポット投稿フォームを閉じる';
        icon.textContent = '▲';
        updateCooldownUI();
    } else {
        wrapper.style.display = 'none';
        btn.firstElementChild.textContent = isEditing ? '✏️ 編集フォームを開く（編集中）' : '📝 新規スポット投稿フォームを開く';
        icon.textContent = '▼';
    }
}

function togglePostForm() {
    setPostFormOpen(document.getElementById('post_form_wrapper').style.display === 'none');
}

function toggleManageForm() {
    const wrapper = document.getElementById('manage_form_wrapper');
    const btn = document.getElementById('toggle_manage_form_btn');
    const icon = document.getElementById('toggle_manage_form_icon');
    const isHidden = wrapper.style.display === 'none';
    if (isHidden) {
        wrapper.style.display = 'grid';
        btn.firstElementChild.textContent = '🔧 投稿の編集・🗑️ 削除メニューを閉じる';
        icon.textContent = '▲';
    } else {
        wrapper.style.display = 'none';
        btn.firstElementChild.textContent = '🔧 投稿の編集・🗑️ 削除メニューを開く';
        icon.textContent = '▼';
    }
}

function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    return {
        r: parseInt(clean.substring(0, 2), 16),
        g: parseInt(clean.substring(2, 4), 16),
        b: parseInt(clean.substring(4, 6), 16)
    };
}

function mixWithWhite(hex, whiteRatio) {
    const { r, g, b } = hexToRgb(hex);
    return `rgb(${Math.round(r + (255 - r) * whiteRatio)}, ${Math.round(g + (255 - g) * whiteRatio)}, ${Math.round(b + (255 - b) * whiteRatio)})`;
}

function darkenHex(hex, factor) {
    const { r, g, b } = hexToRgb(hex);
    return `rgb(${Math.round(r * factor)}, ${Math.round(g * factor)}, ${Math.round(b * factor)})`;
}

function getRelativeLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const toLinear = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getReadableAccentColor(hex, isDark) {
    const lum = getRelativeLuminance(hex);
    if (isDark) {
        if (lum < 0.12) return mixWithWhite(hex, 0.58);
        if (lum < 0.25) return mixWithWhite(hex, 0.35);
        return hex;
    } else {
        if (lum > 0.72) return darkenHex(hex, 0.44);
        if (lum > 0.50) return darkenHex(hex, 0.56);
        if (lum > 0.34) return darkenHex(hex, 0.72);
        return hex;
    }
}

function getContrastTextColor(hex) {
    return getRelativeLuminance(hex) > 0.36 ? '#222222' : '#ffffff';
}

function updatePWATheme(themeColor, bgColor, iconLabel) {
    const meta = document.getElementById('meta_theme_color');
    if (meta) meta.setAttribute('content', themeColor);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, mixWithWhite(themeColor, 0.22));
    grad.addColorStop(1, themeColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(256, 230, 145, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '150px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍽️', 256, 238);

    ctx.fillStyle = getContrastTextColor(themeColor);
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(iconLabel, 256, 435);

    const iconDataUrl = canvas.toDataURL('image/png');
    const appleIcon = document.getElementById('apple_touch_icon');
    if (appleIcon) appleIcon.href = iconDataUrl;

    const manifest = {
        name: '旅とグルメの推しスポット掲示板',
        short_name: iconLabel,
        start_url: location.href,
        display: 'standalone',
        background_color: bgColor,
        theme_color: themeColor,
        icons: [{ src: iconDataUrl, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
    };
    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
    const manifestLink = document.getElementById('pwa_manifest');
    if (manifestLink) manifestLink.href = URL.createObjectURL(manifestBlob);
}

function applyOshiTheme(themeKey) {
    const root = document.documentElement;
    const isDark = document.body.classList.contains('dark-mode');
    const targetTheme = GROUP_THEMES[themeKey] || null;
    if (!themeKey || themeKey === 'default' || !targetTheme) {
        root.style.setProperty('--theme-color', '#e67e22');
        root.style.setProperty('--theme-accent', isDark ? '#f5b041' : '#d35400');
        root.style.setProperty('--theme-text', '#ffffff');
        root.style.setProperty('--theme-bg', isDark ? '#181512' : '#fff8f1');
        root.style.setProperty('--theme-border', isDark ? '#4d3e30' : '#f2d5b8');
        root.style.setProperty('--theme-badge-bg', isDark ? '#3a2b1d' : '#fdebd0');
        root.style.setProperty('--theme-badge-text', isDark ? '#fad7a0' : '#a04000');
        updatePWATheme('#e67e22', '#fff8f1', '旅とグルメ');
        return;
    }
    const mainColor = targetTheme.bg;
    const textColor = getContrastTextColor(mainColor);
    const accentColor = getReadableAccentColor(mainColor, isDark);
    const bgColor = isDark ? '#181512' : mixWithWhite(mainColor, 0.94);
    const borderColor = isDark ? mixWithWhite(mainColor, 0.25) : mixWithWhite(mainColor, 0.68);
    const badgeBg = isDark ? darkenHex(mainColor, 0.32) : mixWithWhite(mainColor, 0.86);
    const badgeText = isDark ? mixWithWhite(mainColor, 0.78) : getReadableAccentColor(mainColor, false);

    root.style.setProperty('--theme-color', mainColor);
    root.style.setProperty('--theme-accent', accentColor);
    root.style.setProperty('--theme-text', textColor);
    root.style.setProperty('--theme-bg', bgColor);
    root.style.setProperty('--theme-border', borderColor);
    root.style.setProperty('--theme-badge-bg', badgeBg);
    root.style.setProperty('--theme-badge-text', badgeText);

    updatePWATheme(mainColor, mixWithWhite(mainColor, 0.94), targetTheme.shortName || '旅とグルメ');
}

function changeThemeOshi(themeKey) {
    try { localStorage.setItem(THEME_STORAGE_KEY, themeKey); } catch (e) {}
    applyOshiTheme(themeKey);
}

async function hashPassword(plain) {
    if (!plain) return '';
    if (window.crypto && window.crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(plain));
        return 'sha256:' + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return plain;
}

async function verifyPostPassword(inputPlain, storedPass) {
    if (isAdminMode) return 'admin';
    if (!inputPlain || !storedPass) return null;
    const inputHash = await hashPassword(inputPlain);
    if (storedPass.startsWith('sha256:')) return inputHash === storedPass ? 'user' : null;
    return inputPlain === storedPass ? 'user' : null;
}

function showMessage(text, isError = false) {
    const box = document.getElementById('msg_box');
    box.textContent = text;
    box.className = isError ? 'msg error' : 'msg';
    box.style.display = 'block';
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatComment(text, hideSpoilers, highlightQuery = '') {
    if (hideSpoilers) {
        const escaped = escapeHtml(text);
        return escaped.replace(/\[spoiler\]([\s\S]*?)\[\/spoiler\]/g, '<span class="inline-spoiler-locked" title="穴場・注意書きモードONのためロックされています">🙈 折りたたみ中</span>');
    }
    const tokenRegex = /(\[spoiler\][\s\S]*?\[\/spoiler\])/g;
    const parts = String(text ?? '').split(tokenRegex);
    return parts.map(part => {
        const spoilerMatch = part.match(/^\[spoiler\]([\s\S]*?)\[\/spoiler\]$/);
        if (spoilerMatch) {
            const innerFormatted = linkifyAndHighlight(spoilerMatch[1], highlightQuery);
            return `<span class="inline-spoiler" data-inline-spoiler="1" title="クリックで表示/非表示">${innerFormatted}</span>`;
        }
        return linkifyAndHighlight(part, highlightQuery);
    }).join('');
}

function nowFormatted() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function initSelects() {
    const catSelect = document.getElementById('category_select');
    const oshiSelect = document.getElementById('oshi_select');
    const searchOshiSelect = document.getElementById('search_oshi_select');
    const searchTagSelect = document.getElementById('search_tag_select');
    const themeOshiSelect = document.getElementById('theme_oshi_select');

    catSelect.innerHTML = Object.entries(CATEGORIES).filter(([k]) => k !== 'all')
        .map(([k, label]) => `<option value="${k}">${escapeHtml(label)}</option>`).join('');

    oshiSelect.innerHTML = Object.entries(MEMBERS)
        .map(([k, info]) => `<option value="${k}">${escapeHtml(info.name)}</option>`).join('');

    const searchFeatureOptionsHtml = Object.entries(MEMBERS).filter(([k]) => k !== 'none')
        .map(([k, info]) => `<option value="${k}">${escapeHtml(getOshiBadgeText(info))}</option>`).join('');

    searchOshiSelect.innerHTML = '<option value="all">すべての特徴バッジ</option>' + searchFeatureOptionsHtml;

    searchTagSelect.innerHTML = '<option value="all">すべての話題タグ</option>' +
        PRESET_TAGS.map(t => `<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');

    const groupThemeOptionsHtml = Object.entries(GROUP_THEMES)
        .map(([k, info]) => `<option value="${k}">${escapeHtml(info.name)}</option>`).join('');
    themeOshiSelect.innerHTML = '<option value="default">デフォルト（カフェ・オレンジ）</option>' + groupThemeOptionsHtml;
}

function wrapWithSpoiler() {
    const textarea = document.getElementById('comment_input');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end) || 'ここに隠したい内容を入力';
    const replacement = '[spoiler]' + selected + '[/spoiler]';
    textarea.value = text.substring(0, start) + replacement + text.substring(end);
    textarea.focus();
    textarea.setSelectionRange(start + 9, start + 9 + selected.length);
    saveDraft();
}

function previewImage(input) {
    const wrap = document.getElementById('image_preview_wrap');
    const img = document.getElementById('image_preview_img');
    if (!input.files || !input.files[0]) { state.selectedImageDataUrl = null; wrap.style.display = 'none'; return; }

    const reader = new FileReader();
    reader.onload = function(e) {
        const tempImg = new Image();
        tempImg.onload = function() {
            const maxDim = 2048;
            let w = tempImg.width, h = tempImg.height;
            if (w > maxDim || h > maxDim) {
                if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
                else { w = Math.round(w * maxDim / h); h = maxDim; }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(tempImg, 0, 0, w, h);
            const compressed = canvas.toDataURL('image/jpeg', 0.88);
            if (compressed.length > MAX_IMAGE_DATA_URL_LEN) {
                state.selectedImageDataUrl = null; wrap.style.display = 'none'; input.value = '';
                showMessage('画像サイズが大きすぎるため添付できません。別の画像をお試しください。', true);
                return;
            }
            state.selectedImageDataUrl = compressed; img.src = compressed; wrap.style.display = 'flex';
        };
        tempImg.src = e.target.result;
    };
    reader.readAsDataURL(input.files[0]);
}

function clearSelectedImage() {
    document.getElementById('image_input').value = '';
    document.getElementById('image_preview_wrap').style.display = 'none';
    state.selectedImageDataUrl = null;
}

function openLightbox(src) {
    const modal = document.getElementById('image_lightbox_modal');
    const img = document.getElementById('lightbox_img');
    if (!modal || !img || !src) return;
    img.src = src;
    modal.style.display = 'flex';
}

function closeLightbox() {
    const modal = document.getElementById('image_lightbox_modal');
    const img = document.getElementById('lightbox_img');
    if (modal) modal.style.display = 'none';
    if (img) img.src = '';
}

function setReply(id) {
    setPostFormOpen(true);
    const replyInput = document.getElementById('reply_to_input');
    replyInput.value = id;
    replyInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('comment_input').focus();
    saveDraft();
}

function resetForm() {
    const editInput = document.getElementById('edit_target_id');
    editInput.value = '';
    editInput.dataset.originalDate = '';
    document.getElementById('form_title').textContent = '📝 スポット紹介 / リプライ';
    document.getElementById('cancel_edit_btn').style.display = 'none';
    document.getElementById('name_input').value = '';
    const spotEl = document.getElementById('spot_name_input');
    if (spotEl) spotEl.value = '';
    document.getElementById('reply_to_input').value = '';
    document.getElementById('comment_input').value = '';
    document.getElementById('pass_input').value = '';
    document.getElementById('pass_input').placeholder = '編集・削除用パスワード（任意）';

    document.getElementById('enable_song_cb').checked = false;
    document.getElementById('song_title_input').value = '';
    document.getElementById('song_url_input').value = '';
    toggleSubFeatureBox('enable_song_cb', 'song_fields_box');

    document.getElementById('enable_poll_cb').checked = false;
    document.getElementById('poll_question_input').value = '';
    for (let i = 1; i <= 4; i++) document.getElementById(`poll_opt_${i}`).value = '';
    toggleSubFeatureBox('enable_poll_cb', 'poll_fields_box');

    document.getElementById('is_spoiler_cb').checked = false;
    document.getElementById('spoiler_label_input').value = '';
    toggleSubFeatureBox('is_spoiler_cb', 'spoiler_label_box');

    document.getElementById('existing_image_wrap').style.display = 'none';
    document.getElementById('remove_image_cb').checked = false;
    state.selectedOshis = [];
    state.selectedTags = [];
    renderSelectedOshiChips();
    renderPresetTagChips();
    clearSelectedImage();
    restoreDraftOrProfile();
    if (state.cat !== 'all') {
        document.getElementById('category_select').value = state.cat;
    }
    updateCooldownUI();
    setPostFormOpen(false);
}

function cancelEdit() { resetForm(); showMessage('編集モードをキャンセルしました。'); }

function collectSongFromForm() {
    if (!document.getElementById('enable_song_cb').checked) return null;
    const rawUrl = document.getElementById('song_url_input').value.trim();
    const title = document.getElementById('song_title_input').value.trim().slice(0, 100);
    if (!rawUrl && !title) return null;
    const safeUrl = sanitizeHttpUrl(rawUrl);
    if (!safeUrl) throw new Error('マップ・公式サイトリンクには https:// または http:// から始まる有効なURLを入力してください。');
    return { title, url: safeUrl };
}

function collectPollFromForm(existingPoll = null) {
    if (!document.getElementById('enable_poll_cb').checked) return null;
    const question = document.getElementById('poll_question_input').value.trim().slice(0, 100);
    const rawOpts = [];
    for (let i = 1; i <= 4; i++) {
        const val = document.getElementById(`poll_opt_${i}`).value.trim().slice(0, 50);
        if (val) rawOpts.push(val);
    }
    if (!question || rawOpts.length < 2) {
        throw new Error('アンケートを付ける場合は「質問文」と「2つ以上の選択肢」を入力してください。');
    }
    const options = rawOpts.map((label, idx) => {
        const prevVotes = (existingPoll && Array.isArray(existingPoll.options) && existingPoll.options[idx] && existingPoll.options[idx].label === label)
            ? (Number(existingPoll.options[idx].votes) || 0)
            : 0;
        return { label, votes: prevVotes };
    });
    return { question, options };
}

async function handlePostSubmit(e) {
    e.preventDefault();
    const submitBtn = document.getElementById('submit_btn');
    const editInput = document.getElementById('edit_target_id');
    const editTargetId = editInput.value;

    if (!editTargetId) {
        const remain = getRemainingCooldownSec();
        if (remain > 0) { updateCooldownUI(); showMessage(`連投防止のため、あと ${remain} 秒待ってから投稿してください。`, true); return; }
    }

    const rawCategory = document.getElementById('category_select').value;
    const category = CATEGORIES[rawCategory] && rawCategory !== 'all' ? rawCategory : 'other';
    const oshisToSave = state.selectedOshis.slice(0, MAX_OSHI_BADGES);
    const primaryOshi = oshisToSave[0] || 'none';
    const tagsToSave = [...state.selectedTags];
    const name = document.getElementById('name_input').value.trim();
    const spotName = (document.getElementById('spot_name_input')?.value || '').trim().slice(0, MAX_SPOT_NAME_LEN);
    const replyRaw = document.getElementById('reply_to_input').value.trim();
    const parsedReply = replyRaw !== '' ? parseInt(replyRaw, 10) : null;
    const replyTo = (parsedReply !== null && Number.isFinite(parsedReply) && parsedReply > 0) ? parsedReply : null;
    const comment = document.getElementById('comment_input').value.trim();
    const isSpoiler = document.getElementById('is_spoiler_cb').checked;
    const spoilerLabel = document.getElementById('spoiler_label_input').value.trim().slice(0, 100);
    const rawPass = document.getElementById('pass_input').value;
    const removeImage = document.getElementById('remove_image_cb').checked;

    if (!name || !comment) { showMessage('名前と感想・コメントは必須です。', true); return; }
    if (name.length > MAX_NAME_LEN) { showMessage(`名前は ${MAX_NAME_LEN} 文字以内で入力してください。`, true); return; }
    if (comment.length > MAX_COMMENT_LEN) { showMessage(`コメントは ${MAX_COMMENT_LEN} 文字以内で入力してください。`, true); return; }

    let songData = null;
    let pollData = null;
    try {
        songData = collectSongFromForm();
        const existingTarget = editTargetId ? postsCache.find(p => Number(p.id) === parseInt(editTargetId, 10)) : null;
        pollData = collectPollFromForm(existingTarget?.poll || null);
    } catch (valErr) {
        showMessage(valErr.message, true);
        return;
    }

    const pollTexts = pollData ? [pollData.question, ...pollData.options.map(o => o.label)] : [];
    const matchedNg = findMatchedNgWord(name, spotName, comment, spoilerLabel, songData?.title || '', ...pollTexts);
    if (matchedNg) { showMessage(`🚫 不適切な表現・禁止ワード（「${matchedNg}」）が含まれているため投稿できません。`, true); return; }

    submitBtn.disabled = true;
    try {
        if (!editTargetId) {
            const newId = await getNextPostId();
            const hashedPass = await hashPassword(rawPass);
            const newPost = {
                id: newId, category, oshi: primaryOshi, oshis: oshisToSave, tags: tagsToSave,
                reply_to: replyTo, name, spot_name: spotName, comment, image: state.selectedImageDataUrl || null,
                song: songData, poll: pollData,
                is_spoiler: isSpoiler, spoiler_label: spoilerLabel, date: nowFormatted(),
                pass: hashedPass, likes: 0, reports: 0, pinned: false
            };
            if (useFirebase) await set(ref(db, `bbs_posts/${newId}`), newPost);
            else {
                const nextPosts = [...postsCache, newPost];
                if (saveLocalPosts(nextPosts)) { postsCache = nextPosts; render(); }
            }
            initialLastSeenId = Math.max(initialLastSeenId, newId);
            saveLastSeenId(initialLastSeenId);
            saveUserProfile(name, category, oshisToSave);
            clearDraft(false);
            recordPostTimestamp();
            state.page = 1;
            resetForm();
            showMessage(`新規スポット投稿（No.${newId}）を送信しました！`);
        } else {
            const rawTargetId = parseInt(editTargetId, 10);
            const originalDate = editInput.dataset.originalDate || '';
            let target = postsCache.find(p => Number(p.id) === rawTargetId);
            if (!target || (originalDate && target.date !== originalDate)) {
                target = postsCache.find(p => originalDate && p.date === originalDate);
            }
            if (!target) { showMessage('編集対象の投稿はすでに削除されたため、更新を中止しました。', true); resetForm(); return; }
            const actualTargetId = Number(target.id);
            let nextImage = target.image || null;
            if (state.selectedImageDataUrl) nextImage = state.selectedImageDataUrl;
            else if (removeImage) nextImage = null;

            const nextPass = rawPass !== '' ? await hashPassword(rawPass) : (target.pass || '');
            const updates = {
                category, oshi: primaryOshi, oshis: oshisToSave, tags: tagsToSave,
                reply_to: replyTo, name, spot_name: spotName, comment, image: nextImage,
                song: songData, poll: pollData,
                is_spoiler: isSpoiler, spoiler_label: spoilerLabel,
                date: nowFormatted() + ' (編集済)', pass: nextPass
            };
            if (useFirebase) await update(ref(db, `bbs_posts/${actualTargetId}`), updates);
            else { Object.assign(target, updates); if (saveLocalPosts(postsCache)) render(); }
            resetForm();
            showMessage(`投稿番号 ${actualTargetId} を編集しました！`);
        }
    } catch (err) {
        console.error(err);
        showMessage('送信中にエラーが発生しました。', true);
    } finally {
        updateCooldownUI();
    }
}

async function handleDeleteSubmit(e) {
    e.preventDefault();
    if (isCurrentlyEditingAnyPost()) { showMessage('⚠️ 投稿の編集中は削除操作を行えません。', true); return; }
    const deleteId = parseInt(document.getElementById('delete_id_input').value, 10);
    const deletePass = document.getElementById('delete_pass_input').value;
    const target = postsCache.find(p => Number(p.id) === deleteId);
    if (!target) { showMessage('指定された投稿番号が見つかりません。', true); return; }

    const role = await verifyPostPassword(deletePass, target.pass);
    if (role) {
        try {
            await removeAndReindexPosts(deleteId);
            document.getElementById('delete_id_input').value = '';
            document.getElementById('delete_pass_input').value = '';
            const prefix = role === 'admin' ? '🛡️ 【管理者権限】' : '';
            showMessage(`${prefix}投稿番号 ${deleteId} を削除し、番号を振り直しました。`);
        } catch (err) {
            console.error(err);
            showMessage('削除中にエラーが発生しました。', true);
        }
    } else {
        showMessage('パスワードが一致しないため削除できません。', true);
    }
}

async function handleEditLoad(e) {
    e.preventDefault();
    const editId = parseInt(document.getElementById('edit_id_input').value, 10);
    const editPass = document.getElementById('edit_pass_input').value;
    const target = postsCache.find(p => Number(p.id) === editId);
    if (!target) { showMessage('指定された投稿番号が見つかりません。', true); return; }

    const role = await verifyPostPassword(editPass, target.pass);
    if (role) {
        document.getElementById('edit_id_input').value = '';
        document.getElementById('edit_pass_input').value = '';
        populateEditForm(target, role === 'admin');
    } else {
        showMessage('パスワードが一致しないため編集できません。', true);
    }
}

async function toggleLike(id) {
    const numId = Number(id);
    if (!Number.isFinite(numId)) return;
    const target = postsCache.find(p => Number(p.id) === numId);
    const uniqueKey = target ? getPostUniqueKey(target) : '';
    const alreadyLiked = target ? isPostLiked(target) : state.likedIds.has(numId);
    const delta = alreadyLiked ? -1 : 1;

    if (alreadyLiked) {
        state.likedIds.delete(numId);
        if (uniqueKey) likedKeysSet.delete(uniqueKey);
    } else {
        state.likedIds.add(numId);
        if (uniqueKey) likedKeysSet.add(uniqueKey);
    }
    saveIdSet(LIKED_IDS_STORAGE_KEY, state.likedIds);
    saveStringSet(LIKED_KEYS_STORAGE_KEY, likedKeysSet);

    if (target) target.likes = Math.max(0, (Number(target.likes) || 0) + delta);
    render();

    if (useFirebase) {
        try {
            const likesRef = ref(db, `bbs_posts/${numId}/likes`);
            await runTransaction(likesRef, (currentLikes) => Math.max(0, (Number(currentLikes) || 0) + delta));
        } catch (err) { console.error(err); }
    } else if (target) {
        saveLocalPosts(postsCache);
    }
}

async function reportPost(id) {
    const numId = Number(id);
    if (state.reportedIds.has(numId)) { showMessage('この投稿はすでに通報済みです。', true); return; }
    if (!confirm(`投稿 No.${numId} を不適切な投稿として通報しますか？`)) return;
    state.reportedIds.add(numId);
    saveIdSet(REPORTED_IDS_STORAGE_KEY, state.reportedIds);

    if (useFirebase) {
        try {
            const repRef = ref(db, `bbs_posts/${numId}/reports`);
            await runTransaction(repRef, (cur) => (Number(cur) || 0) + 1);
            showMessage(`🚩 投稿 No.${numId} の通報を受け付けました。`);
        } catch (err) { console.error(err); }
    } else {
        const target = postsCache.find(p => Number(p.id) === numId);
        if (target) { target.reports = (Number(target.reports) || 0) + 1; saveLocalPosts(postsCache); render(); }
        showMessage(`🚩 投稿 No.${numId} の通報を受け付けました。`);
    }
}

function showReplyPreview(targetEl, replyToId) {
    const tooltip = document.getElementById('reply_preview_tooltip');
    const targetPost = postsCache.find(p => Number(p.id) === Number(replyToId));
    if (!targetPost) {
        tooltip.innerHTML = `<strong>No.${escapeHtml(replyToId)}</strong><div style="color:var(--text-sub);margin-top:4px;">元の投稿は削除されたか見つかりません。</div>`;
    } else {
        const snippet = String(targetPost.comment || '').slice(0, 120) + ((targetPost.comment || '').length > 120 ? '…' : '');
        tooltip.innerHTML = `
            <div style="font-weight:bold;color:var(--theme-accent);margin-bottom:4px;">↩ No.${targetPost.id} ${escapeHtml(targetPost.name)}</div>
            <div style="white-space:pre-wrap;line-height:1.4;">${escapeHtml(snippet)}</div>
        `;
    }
    const rect = targetEl.getBoundingClientRect();
    tooltip.style.display = 'block';
    const top = Math.min(window.innerHeight - tooltip.offsetHeight - 12, rect.bottom + 6);
    const left = Math.min(window.innerWidth - tooltip.offsetWidth - 12, Math.max(12, rect.left));
    tooltip.style.top = `${Math.max(12, top)}px`;
    tooltip.style.left = `${left}px`;
}

function hideReplyPreview() {
    const tooltip = document.getElementById('reply_preview_tooltip');
    if (tooltip) tooltip.style.display = 'none';
}

function toggleReplyThread(postId) {
    const numId = Number(postId);
    if (state.expandedReplyIds.has(numId)) state.expandedReplyIds.delete(numId);
    else state.expandedReplyIds.add(numId);
    render();
}

function selectCategory(cat) {
    state.cat = cat;
    state.page = 1;
    if (cat !== 'all' && !isCurrentlyEditingAnyPost()) {
        document.getElementById('category_select').value = cat;
    }
    render();
}

function selectSortMode(sortKey) {
    state.sortBy = sortKey;
    state.page = 1;
    render();
}

function handleSearchSubmit(e) {
    e.preventDefault();
    state.q = document.getElementById('search_q_input').value.trim();
    state.oshi = document.getElementById('search_oshi_select').value;
    state.tag = document.getElementById('search_tag_select').value;
    state.page = 1;
    render();
}

function filterByTagPill(tag) {
    state.tag = tag;
    state.page = 1;
    document.getElementById('search_tag_select').value = tag;
    document.getElementById('list-top').scrollIntoView({ behavior: 'smooth' });
    render();
}

function clearSearch() {
    state.q = ''; state.oshi = 'all'; state.tag = 'all'; state.page = 1;
    document.getElementById('search_q_input').value = '';
    document.getElementById('search_oshi_select').value = 'all';
    document.getElementById('search_tag_select').value = 'all';
    render();
}

function toggleHideSpoiler() { state.hideSpoiler = !state.hideSpoiler; state.page = 1; render(); }
function toggleOnlyImage() { state.onlyImage = !state.onlyImage; state.page = 1; render(); }
function changePage(page) { state.page = page; render(); document.getElementById('list-top').scrollIntoView({ behavior: 'smooth' }); }

function jumpToPost(id) {
    const el = document.getElementById('post-' + id);
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
        state.cat = 'all'; state.sortBy = 'newest'; state.q = ''; state.oshi = 'all'; state.tag = 'all'; state.onlyImage = false; state.page = 1;
        render();
        setTimeout(() => { document.getElementById('post-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
    }
}

function markAllAsRead() {
    const maxId = postsCache.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    initialLastSeenId = maxId;
    saveLastSeenId(maxId);
    render();
}

function buildAdminCardActionsHtml(row) {
    if (!isAdminMode) return '';
    const repCount = Number(row.reports) || 0;
    const resetBtnHtml = repCount > 0
        ? `<button type="button" class="admin-card-btn" data-admin-reset-report-id="${row.id}">🚩 通報リセット (${repCount})</button>`
        : '';
    return `
        <span class="admin-card-actions">
            ${resetBtnHtml}
            <button type="button" class="admin-card-btn" data-admin-pin-id="${row.id}">${row.pinned ? '📌 固定解除' : '📌 ピン留め'}</button>
            <button type="button" class="admin-card-btn" data-admin-edit-id="${row.id}">✏️ 編集</button>
            <button type="button" class="admin-card-btn danger" data-admin-del-id="${row.id}">🗑️ 削除</button>
        </span>
    `;
}

function buildShareActionsHtml(row) {
    const xUrl = buildXShareUrl(row);
    const saved = isPostBookmarked(row);
    return `
        <button type="button" class="share-btn ${saved ? 'bookmarked' : ''}" data-bookmark-id="${row.id}" title="ブックマーク保存/解除">${saved ? '🔖 保存済' : '🔖 保存'}</button>
        <button type="button" class="share-btn" data-copy-link-id="${row.id}" title="この投稿へのリンクをコピー">🔗 リンク</button>
        <a href="${escapeHtml(xUrl)}" target="_blank" rel="noopener noreferrer" class="share-btn" title="Xでシェア">𝕏 シェア</a>
    `;
}

function buildPostBodyHtml(row) {
    const isSpoiler = Boolean(row.is_spoiler);
    const reportLimit = row.image ? 2 : REPORT_HIDE_THRESHOLD;
    const isReported = (Number(row.reports) || 0) >= reportLimit;
    const spoilerTitle = row.spoiler_label ? highlightText(row.spoiler_label, state.q) : '穴場・注意書きの内容を表示する';
    const spotTitleHtml = row.spot_name ? `<div class="spot-name-title">📍 ${highlightText(row.spot_name, state.q)}</div>` : '';
    const tagsHtml = buildPostTagsHtml(row);
    const commentHtml = `<div class="post-comment">${formatComment(row.comment, state.hideSpoiler, state.q)}</div>`;
    const songHtml = buildSongCardHtml(row);
    const pollHtml = buildPollCardHtml(row);
    const imageHtml = row.image ? `<div class="post-image-wrap"><img src="${escapeHtml(row.image)}" alt="添付画像" data-zoom-img="1"></div>` : '';
    const inner = spotTitleHtml + tagsHtml + commentHtml + songHtml + pollHtml + imageHtml;

    if (isReported) return `<details class="reported-box"><summary>🚩 通報が一定数集まったため自動折りたたみ中です（クリックして内容を確認）</summary><div style="margin-top:8px;">${inner}</div></details>`;
    if (isSpoiler) return `<details class="spoiler-box"><summary>⚠️ ${spoilerTitle}</summary>${inner}</details>`;
    return inner;
}

function render() {
    const posts = postsCache;
    if (state.showStats) renderStats();

    const repliesMap = new Map();
    for (const p of posts) {
        if (p.reply_to != null && p.reply_to !== '') {
            const parentId = Number(p.reply_to);
            if (!repliesMap.has(parentId)) repliesMap.set(parentId, []);
            repliesMap.get(parentId).push(p);
        }
    }
    for (const list of repliesMap.values()) list.sort((a, b) => Number(a.id) - Number(b.id));

    const unreadPosts = posts.filter(p => Number(p.id) > initialLastSeenId);
    const unreadBanner = document.getElementById('unread_banner');
    if (unreadPosts.length > 0) {
        document.getElementById('unread_banner_text').textContent = `✨ 前回のアクセス以降に ${unreadPosts.length} 件の新しいスポット投稿があります！`;
        unreadBanner.style.display = 'flex';
    } else {
        unreadBanner.style.display = 'none';
    }

    const pinnedPosts = posts.filter(p => Boolean(p.pinned)).sort((a, b) => Number(b.id) - Number(a.id));
    const pinnedSection = document.getElementById('pinned_section');
    const pinnedList = document.getElementById('pinned_list');
    if (pinnedPosts.length > 0) {
        pinnedList.innerHTML = pinnedPosts.map(row => {
            const catName = CATEGORIES[row.category] || 'その他';
            const oshiBadges = buildOshiBadgesHtml(row);
            return `
                <div class="pickup-card" style="border-color:#91caff;">
                    <div class="post-header">
                        <span class="pinned-badge">📌 固定表示</span>
                        <strong>No.${row.id}</strong>
                        <span class="badge">${escapeHtml(catName)}</span>
                        <strong>${highlightText(row.name, state.q)}</strong>
                        ${oshiBadges}
                        <span class="jump-link" style="color:#1890ff;" data-jump-id="${row.id}">元の投稿へ移動 ↓</span>
                    </div>
                    ${buildPostBodyHtml(row)}
                    <div class="post-footer"><div class="post-footer-right">${buildShareActionsHtml(row)}${buildAdminCardActionsHtml(row)}</div></div>
                </div>
            `;
        }).join('');
        pinnedSection.style.display = 'block';
    } else {
        pinnedSection.style.display = 'none';
    }

    const nowMs = Date.now();
    const activeTrendingWindow = TRENDING_WINDOWS.find(w => w.hours === state.trendingHours) || TRENDING_WINDOWS[1];

    const trendingCandidates = posts
        .filter(p => (!state.hideSpoiler || !p.is_spoiler) && (Number(p.reports) || 0) < REPORT_HIDE_THRESHOLD)
        .map(p => ({
            post: p,
            score: calcTrendingScore(p, repliesMap, activeTrendingWindow.hours, nowMs),
            replyCount: (repliesMap.get(Number(p.id)) || []).length
        }))
        .filter(item => item.score > 0)
        .sort((a, b) => (b.score - a.score) || (Number(b.post.id) - Number(a.post.id)))
        .slice(0, 3);

    const trendingSection = document.getElementById('trending_section');
    const trendingList = document.getElementById('trending_list');
    const trendingTabs = document.getElementById('trending_window_tabs');
    if (trendingSection && trendingList) {
        if (trendingTabs) {
            trendingTabs.innerHTML = TRENDING_WINDOWS.map(w => `
                <button type="button" class="sort-tab ${w.hours === activeTrendingWindow.hours ? 'active' : ''}" data-trending-hours="${w.hours}">
                    直近${escapeHtml(w.label)}
                </button>
            `).join('');
        }

        if (trendingCandidates.length > 0) {
            trendingList.innerHTML = trendingCandidates.map((item, idx) => {
                const row = item.post;
                const catName = CATEGORIES[row.category] || 'その他';
                const oshiBadges = buildOshiBadgesHtml(row);
                const likedClass = isPostLiked(row) ? 'liked' : '';
                return `
                    <div class="pickup-card" style="border-color:#ffbb96;">
                        <div class="post-header">
                            <span class="rank-badge" style="background:#fa541c;color:#fff;">🔥 注目 #${idx + 1}</span>
                            <strong>No.${row.id}</strong>
                            <span class="badge">${escapeHtml(catName)}</span>
                            <strong>${highlightText(row.name, state.q)}</strong>
                            ${oshiBadges}
                            <span style="font-size:0.82em;color:var(--text-sub);">💬返信${item.replyCount}</span>
                            <span class="jump-link" data-jump-id="${row.id}">元の投稿へ移動 ↓</span>
                        </div>
                        ${buildPostBodyHtml(row)}
                        <div class="post-footer">
                            <div class="post-footer-right">
                                ${buildShareActionsHtml(row)}
                                ${buildAdminCardActionsHtml(row)}
                                <button type="button" class="like-btn ${likedClass}" data-like-id="${row.id}">❤️ 行きたい！ <span>${Number(row.likes) || 0}</span></button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            trendingList.innerHTML = `<div style="font-size:0.88em;color:var(--text-sub);padding:6px 2px;">直近${escapeHtml(activeTrendingWindow.label)}でリアクションが付いた投稿はまだありません。上のボタンから期間を切り替えられます。</div>`;
        }
        trendingSection.style.display = posts.length > 0 ? 'block' : 'none';
    }

    const topCandidates = posts
        .filter(p => (Number(p.likes) || 0) > 0 && (!state.hideSpoiler || !p.is_spoiler) && (Number(p.reports) || 0) < REPORT_HIDE_THRESHOLD)
        .sort((a, b) => (Number(b.likes) - Number(a.likes)) || (Number(b.id) - Number(a.id)))
        .slice(0, 3);

    const pickupSection = document.getElementById('pickup_section');
    const pickupList = document.getElementById('pickup_list');
    if (topCandidates.length > 0) {
        const medals = ['🥇 1位', '🥈 2位', '🥉 3位'];
        pickupList.innerHTML = topCandidates.map((row, idx) => {
            const catName = CATEGORIES[row.category] || 'その他';
            const oshiBadges = buildOshiBadgesHtml(row);
            const likedClass = isPostLiked(row) ? 'liked' : '';
            return `
                <div class="pickup-card">
                    <div class="post-header">
                        <span class="rank-badge">${medals[idx]}</span>
                        <strong>No.${row.id}</strong>
                        <span class="badge">${escapeHtml(catName)}</span>
                        <strong>${highlightText(row.name, state.q)}</strong>
                        ${oshiBadges}
                        <span class="jump-link" data-jump-id="${row.id}">元の投稿へ移動 ↓</span>
                    </div>
                    ${buildPostBodyHtml(row)}
                    <div class="post-footer">
                        <div class="post-footer-right">
                            ${buildShareActionsHtml(row)}
                            ${buildAdminCardActionsHtml(row)}
                            <button type="button" class="like-btn ${likedClass}" data-like-id="${row.id}">❤️ 行きたい！ <span>${Number(row.likes) || 0}</span></button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        pickupSection.style.display = 'block';
    } else {
        pickupSection.style.display = 'none';
    }

    document.querySelectorAll('#sort_tabs .sort-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-sort') === state.sortBy);
    });

    document.getElementById('category_tabs').innerHTML = Object.entries(CATEGORIES).map(([k, label]) => `
        <button type="button" class="tab ${state.cat === k ? 'active' : ''}" data-cat="${k}">${escapeHtml(label)}</button>
    `).join('');

    const qLower = state.q.toLowerCase();
    const baseFiltered = posts.filter(p => {
        if (state.sortBy === 'bookmarks' && !isPostBookmarked(p)) return false;
        if (state.cat !== 'all' && p.category !== state.cat) return false;
        const postOshis = getPostOshiKeys(p);
        if (state.oshi !== 'all' && !postOshis.includes(state.oshi)) return false;
        const postTags = getPostTags(p);
        if (state.tag !== 'all' && !postTags.includes(state.tag)) return false;
        if (state.onlyImage && !p.image) return false;
        if (qLower !== '') {
            const oshiNames = postOshis.map(k => MEMBERS[k]?.name || '').join(' ');
            const songText = p.song?.title || '';
            const pollText = p.poll ? `${p.poll.question} ${(p.poll.options || []).map(o => o.label).join(' ')}` : '';
            const hay = `${p.name || ''}\n${p.spot_name || ''}\n${p.comment || ''}\n${p.spoiler_label || ''}\n${oshiNames}\n${postTags.join(' ')}\n${songText}\n${pollText}`.toLowerCase();
            if (!hay.includes(qLower)) return false;
        }
        return true;
    });

    let hiddenSpoilerCount = 0;
    const filtered = baseFiltered.filter(p => {
        if (state.hideSpoiler && p.is_spoiler) { hiddenSpoilerCount++; return false; }
        return true;
    }).sort((a, b) => {
        if (state.sortBy === 'trending') {
            const scoreA = calcTrendingScore(a, repliesMap, activeTrendingWindow.hours, nowMs);
            const scoreB = calcTrendingScore(b, repliesMap, activeTrendingWindow.hours, nowMs);
            return (scoreB - scoreA) || (Number(b.id) - Number(a.id));
        }
        if (state.sortBy === 'likes') {
            return (Number(b.likes || 0) - Number(a.likes || 0)) || (Number(b.id) - Number(a.id));
        }
        if (state.sortBy === 'replies') {
            const repA = (repliesMap.get(Number(a.id)) || []).length;
            const repB = (repliesMap.get(Number(b.id)) || []).length;
            return (repB - repA) || (Number(b.id) - Number(a.id));
        }
        return Number(b.id) - Number(a.id);
    });

    const spoilerBtn = document.getElementById('spoiler_toggle_btn');
    spoilerBtn.classList.toggle('active', state.hideSpoiler);
    spoilerBtn.textContent = state.hideSpoiler ? '🛡️ 穴場・注意書きモード：ON（解除）' : '🛡️ 穴場・注意書きモード：OFF（隠す）';

    const imageBtn = document.getElementById('image_toggle_btn');
    imageBtn.classList.toggle('active', state.onlyImage);
    imageBtn.textContent = state.onlyImage ? '📷 画像付き投稿のみ：ON（解除）' : '📷 画像付き投稿のみ：OFF（写真だけ表示）';

    const hiddenNote = document.getElementById('spoiler_hidden_note');
    if (state.hideSpoiler && hiddenSpoilerCount > 0) {
        hiddenNote.textContent = `※ 穴場・注意書き投稿 ${hiddenSpoilerCount} 件を非表示中`;
        hiddenNote.style.display = 'inline';
    } else {
        hiddenNote.style.display = 'none';
    }

    document.getElementById('clear_search_btn').style.display = (state.q !== '' || state.oshi !== 'all' || state.tag !== 'all') ? 'inline-block' : 'none';

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / PER_PAGE));
    if (state.page > totalPages) state.page = totalPages;
    const offset = (state.page - 1) * PER_PAGE;
    const paged = filtered.slice(offset, offset + PER_PAGE);

    document.getElementById('list_count_info').innerHTML = totalFiltered > 0
        ? `全 <strong>${totalFiltered}</strong> 件中 <strong>${offset + 1}〜${Math.min(offset + PER_PAGE, totalFiltered)}</strong> 件を表示 （${state.page} / ${totalPages} ページ）`
        : '全 0 件';

    const statusParts = [];
    if (state.sortBy === 'trending') statusParts.push(`【🔥急上昇順（直近${escapeHtml(activeTrendingWindow.label)}）】`);
    if (state.sortBy === 'bookmarks') statusParts.push('【🔖ブックマーク】');
    if (state.onlyImage) statusParts.push('【📷画像付きのみ】');
    if (state.tag !== 'all') statusParts.push(`【#${escapeHtml(state.tag)}】`);
    if (state.q !== '') statusParts.push(`「${escapeHtml(state.q)}」`);
    if (state.oshi !== 'all' && MEMBERS[state.oshi]) statusParts.push(`【${escapeHtml(getOshiBadgeText(MEMBERS[state.oshi]))}】`);
    document.getElementById('search_status_info').innerHTML = statusParts.length > 0 ? '絞り込み条件：' + statusParts.join(' ') : '';

    const container = document.getElementById('posts_container');
    if (totalFiltered === 0) {
        container.innerHTML = state.sortBy === 'bookmarks'
            ? '<p>ブックマークされた投稿はまだありません。「🔖 保存」から気になるスポットを保存できます。</p>'
            : '<p>条件に一致するスポット投稿はまだありません。最初の投稿をしてみましょう！</p>';
    } else {
        container.innerHTML = paged.map(row => {
            const numId = Number(row.id);
            const catName = CATEGORIES[row.category] || 'その他';
            const borderStyle = buildPostBorderStyle(row);
            const oshiBadges = buildOshiBadgesHtml(row);
            const isNew = numId > initialLastSeenId;
            const newBadgeHtml = isNew ? '<span class="new-badge">NEW</span>' : '';
            const pinBadgeHtml = row.pinned ? '<span class="pinned-badge">📌 固定</span>' : '';

            const replyBadge = row.reply_to
                ? `<div><a href="#post-${row.reply_to}" class="reply-badge" data-jump-id="${row.reply_to}" data-preview-reply-id="${row.reply_to}">&gt;&gt; No.${row.reply_to} へのリプライ</a></div>`
                : '';

            const childReplies = repliesMap.get(numId) || [];
            const isThreadOpen = state.expandedReplyIds.has(numId);
            const repliesBtnHtml = childReplies.length > 0
                ? `<button type="button" class="replies-toggle-btn" data-toggle-thread-id="${numId}">💬 返信 ${childReplies.length}件を${isThreadOpen ? '閉じる ▲' : '表示 ▼'}</button>`
                : '';

            const repliesThreadHtml = (childReplies.length > 0 && isThreadOpen)
                ? `<div class="replies-thread-box" style="display:block;">
                    ${childReplies.map(rep => `
                        <div class="reply-tree-item">
                            <div style="font-size:0.85em;color:var(--text-sub);margin-bottom:3px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                                <strong>No.${rep.id}</strong>
                                <strong>${highlightText(rep.name, state.q)}</strong>
                                ${buildOshiBadgesHtml(rep)}
                                <span>(${escapeHtml(rep.date || '')})</span>
                                <span class="jump-link" data-jump-id="${rep.id}">投稿へ移動</span>
                            </div>
                            <div style="white-space:pre-wrap;">${formatComment(rep.comment, state.hideSpoiler, state.q)}</div>
                        </div>
                    `).join('')}
                </div>`
                : '';

            const likedClass = isPostLiked(row) ? 'liked' : '';
            const reportedClass = state.reportedIds.has(numId) ? 'reported' : '';

            return `
                <div class="post-card" id="post-${row.id}" style="${borderStyle}">
                    <div class="post-header">
                        ${pinBadgeHtml}
                        ${newBadgeHtml}
                        <strong>No.${row.id}</strong>
                        <span class="badge">${escapeHtml(catName)}</span>
                        <strong>${highlightText(row.name, state.q)}</strong>
                        ${oshiBadges}
                        <span>(${escapeHtml(row.date || '')})</span>
                        <span class="reply-link" data-reply-id="${row.id}">↩ この投稿にリプする</span>
                    </div>
                    ${replyBadge}
                    ${buildPostBodyHtml(row)}
                    <div class="post-footer">
                        <div class="post-footer-left">${repliesBtnHtml}</div>
                        <div class="post-footer-right">
                            ${buildShareActionsHtml(row)}
                            ${buildAdminCardActionsHtml(row)}
                            <button type="button" class="report-btn ${reportedClass}" data-report-id="${row.id}" title="不適切な投稿を通報">🚩 ${state.reportedIds.has(numId) ? '通報済' : '通報'}</button>
                            <button type="button" class="like-btn ${likedClass}" data-like-id="${row.id}">❤️ 行きたい！ <span>${Number(row.likes) || 0}</span></button>
                        </div>
                    </div>
                    ${repliesThreadHtml}
                </div>
            `;
        }).join('');
    }

    const nav = document.getElementById('pagination_nav');
    if (totalPages <= 1) {
        nav.innerHTML = '';
    } else {
        let html = state.page > 1
            ? `<button type="button" class="page-link" data-page="${state.page - 1}">« 前のページ</button>`
            : `<span class="page-link disabled">« 前のページ</span>`;
        const startPage = Math.max(1, state.page - 2);
        const endPage = Math.min(totalPages, state.page + 2);
        if (startPage > 1) {
            html += `<button type="button" class="page-link" data-page="1">1</button>`;
            if (startPage > 2) html += `<span style="color:#999;">…</span>`;
        }
        for (let p = startPage; p <= endPage; p++) {
            html += `<button type="button" class="page-link ${p === state.page ? 'active' : ''}" data-page="${p}">${p}</button>`;
        }
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) html += `<span style="color:#999;">…</span>`;
            html += `<button type="button" class="page-link" data-page="${totalPages}">${totalPages}</button>`;
        }
        html += state.page < totalPages
            ? `<button type="button" class="page-link" data-page="${state.page + 1}">次のページ »</button>`
            : `<span class="page-link disabled">次のページ »</span>`;
        nav.innerHTML = html;
    }
}

function exportJson() {
    const blob = new Blob([JSON.stringify(postsCache, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'travel_gourmet_bbs_backup.json';
    a.click();
    URL.revokeObjectURL(url);
}

function importJson(input) {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (!Array.isArray(data)) throw new Error('Invalid format');
            const normalized = data.filter(Boolean).sort((a, b) => Number(a.id) - Number(b.id)).map((item, idx) => ({
                ...item,
                id: idx + 1,
                name: String(item.name || '名無しの旅人').slice(0, MAX_NAME_LEN),
                spot_name: String(item.spot_name || '').slice(0, MAX_SPOT_NAME_LEN),
                comment: String(item.comment || '').slice(0, MAX_COMMENT_LEN),
                date: String(item.date || nowFormatted()),
                likes: Math.max(0, Number(item.likes) || 0),
                reports: Math.max(0, Number(item.reports) || 0),
                image: item.image && String(item.image).length <= MAX_IMAGE_DATA_URL_LEN ? item.image : null
            }));
            if (useFirebase) {
                const postsMap = {};
                for (const item of normalized) postsMap[item.id] = item;
                await set(ref(db, 'bbs_posts'), normalized.length > 0 ? postsMap : null);
                await set(ref(db, 'bbs_meta/last_id'), normalized.length);
                state.page = 1;
                showMessage(`${normalized.length} 件の投稿データを番号を揃えてFirebaseに同期復元しました！`);
            } else if (saveLocalPosts(normalized)) {
                postsCache = normalized;
                state.page = 1;
                handlePostsLoaded();
                showMessage(`${normalized.length} 件の投稿データを読み込みました！`);
            }
        } catch (err) { alert('JSONファイルの形式が正しくありません。'); }
        input.value = '';
    };
    reader.readAsText(file);
}

window.addEventListener('DOMContentLoaded', () => {
    initSelects();
    restoreDraftOrProfile();
    startCooldownWatcher();

    let savedDark = false;
    try { savedDark = localStorage.getItem(DARK_MODE_STORAGE_KEY) === '1'; } catch (e) {}
    applyDarkMode(savedDark);

    let savedTheme = 'default';
    try { savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'default'; } catch (e) {}
    const themeSelect = document.getElementById('theme_oshi_select');
    if (themeSelect && GROUP_THEMES[savedTheme]) themeSelect.value = savedTheme;
    applyOshiTheme(savedTheme);

    document.getElementById('admin_mode_btn').addEventListener('click', handleAdminGoogleLogin);
    document.getElementById('admin_logout_btn').addEventListener('click', handleAdminLogout);

    document.getElementById('toggle_rule_guide_btn').addEventListener('click', () => {
        toggleGuideBox('rule_guide_box', 'toggle_rule_guide_icon', '📖 ルール＆使い方ガイドを閉じる', '📖 ルール＆使い方ガイド', 'toggle_rule_guide_btn');
    });
    document.getElementById('toggle_pwa_guide_btn').addEventListener('click', () => {
        toggleGuideBox('pwa_guide_box', 'toggle_pwa_guide_icon', '📱アプリ化（PWA）ガイドを閉じる', '📱アプリ化（PWA）ガイド', 'toggle_pwa_guide_btn');
    });
    document.getElementById('toggle_creator_guide_btn').addEventListener('click', () => {
        toggleGuideBox('creator_guide_box', 'toggle_creator_guide_icon', '👤 管理人プロフィールを閉じる', '👤 管理人プロフィール', 'toggle_creator_guide_btn');
    });
    document.getElementById('draw_topic_gacha_btn').addEventListener('click', drawTopicGacha);
    document.getElementById('apply_topic_gacha_btn').addEventListener('click', applyTopicGachaToForm);
    document.getElementById('toggle_stats_btn').addEventListener('click', toggleStatsSection);

    document.getElementById('dark_mode_btn').addEventListener('click', toggleDarkMode);
    document.getElementById('theme_oshi_select').addEventListener('change', (e) => changeThemeOshi(e.target.value));
    document.getElementById('toggle_post_form_btn').addEventListener('click', togglePostForm);
    document.getElementById('toggle_manage_form_btn').addEventListener('click', toggleManageForm);
    document.getElementById('category_select').addEventListener('change', () => { saveDraft(); });
    document.getElementById('oshi_select').addEventListener('change', handleOshiSelectChange);
    document.getElementById('clear_oshi_btn').addEventListener('click', clearSelectedOshis);
    document.getElementById('image_input').addEventListener('change', (e) => previewImage(e.target));
    document.getElementById('clear_image_btn').addEventListener('click', clearSelectedImage);

    document.getElementById('enable_song_cb').addEventListener('change', () => { toggleSubFeatureBox('enable_song_cb', 'song_fields_box'); saveDraft(); });
    document.getElementById('enable_poll_cb').addEventListener('change', () => { toggleSubFeatureBox('enable_poll_cb', 'poll_fields_box'); });
    document.getElementById('is_spoiler_cb').addEventListener('change', () => { toggleSubFeatureBox('is_spoiler_cb', 'spoiler_label_box'); saveDraft(); });
    document.getElementById('wrap_spoiler_btn').addEventListener('click', wrapWithSpoiler);
    document.getElementById('cancel_edit_btn').addEventListener('click', cancelEdit);
    document.getElementById('clear_draft_btn').addEventListener('click', () => clearDraft(true));

    ['name_input', 'spot_name_input', 'reply_to_input', 'comment_input', 'spoiler_label_input', 'song_title_input', 'song_url_input'].forEach(elId => {
        const el = document.getElementById(elId);
        if (el) el.addEventListener('input', saveDraft);
    });

    document.getElementById('post_form').addEventListener('submit', handlePostSubmit);
    document.getElementById('delete_form').addEventListener('submit', handleDeleteSubmit);
    document.getElementById('edit_load_form').addEventListener('submit', handleEditLoad);
    document.getElementById('search_form').addEventListener('submit', handleSearchSubmit);
    document.getElementById('clear_search_btn').addEventListener('click', clearSearch);
    document.getElementById('spoiler_toggle_btn').addEventListener('click', toggleHideSpoiler);
    document.getElementById('image_toggle_btn').addEventListener('click', toggleOnlyImage);
    document.getElementById('export_json_btn').addEventListener('click', exportJson);
    document.getElementById('import_json_input').addEventListener('change', (e) => importJson(e.target));

    const backToTopBtn = document.getElementById('back_to_top_btn');
    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    document.getElementById('jump_unread_btn').addEventListener('click', () => {
        const oldestUnread = postsCache.filter(p => Number(p.id) > initialLastSeenId).sort((a, b) => Number(a.id) - Number(b.id))[0];
        if (oldestUnread) jumpToPost(oldestUnread.id);
    });
    document.getElementById('mark_read_btn').addEventListener('click', markAllAsRead);

    document.getElementById('lightbox_close_btn').addEventListener('click', closeLightbox);
    document.getElementById('image_lightbox_modal').addEventListener('click', (e) => {
        if (e.target.id === 'image_lightbox_modal') closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeLightbox();
    });

    document.body.addEventListener('mouseover', (e) => {
        const previewTrigger = e.target.closest('[data-preview-reply-id]');
        if (previewTrigger) showReplyPreview(previewTrigger, previewTrigger.getAttribute('data-preview-reply-id'));
    });
    document.body.addEventListener('mouseout', (e) => {
        if (e.target.closest('[data-preview-reply-id]')) hideReplyPreview();
    });

    document.body.addEventListener('click', (e) => {
        const trendingHoursBtn = e.target.closest('[data-trending-hours]');
        if (trendingHoursBtn) {
            selectTrendingWindow(trendingHoursBtn.getAttribute('data-trending-hours'));
            return;
        }
        const pollOptBtn = e.target.closest('[data-poll-post-id]');
        if (pollOptBtn) {
            handlePollVote(pollOptBtn.getAttribute('data-poll-post-id'), Number(pollOptBtn.getAttribute('data-poll-opt-idx')));
            return;
        }
        const sortBtn = e.target.closest('[data-sort]');
        if (sortBtn) { selectSortMode(sortBtn.getAttribute('data-sort')); return; }
        const bookmarkBtn = e.target.closest('[data-bookmark-id]');
        if (bookmarkBtn) { toggleBookmark(bookmarkBtn.getAttribute('data-bookmark-id')); return; }
        const copyLinkBtn = e.target.closest('[data-copy-link-id]');
        if (copyLinkBtn) { copyPostLink(copyLinkBtn.getAttribute('data-copy-link-id')); return; }
        const adminResetRepBtn = e.target.closest('[data-admin-reset-report-id]');
        if (adminResetRepBtn) { resetReportsById(adminResetRepBtn.getAttribute('data-admin-reset-report-id')); return; }
        const adminPinBtn = e.target.closest('[data-admin-pin-id]');
        if (adminPinBtn) { togglePinById(adminPinBtn.getAttribute('data-admin-pin-id')); return; }
        const adminEditBtn = e.target.closest('[data-admin-edit-id]');
        if (adminEditBtn) { quickEditPostById(adminEditBtn.getAttribute('data-admin-edit-id')); return; }
        const adminDelBtn = e.target.closest('[data-admin-del-id]');
        if (adminDelBtn) { deletePostById(adminDelBtn.getAttribute('data-admin-del-id')); return; }
        const filterOshiBtn = e.target.closest('[data-filter-oshi]');
        if (filterOshiBtn) { filterByOshiKey(filterOshiBtn.getAttribute('data-filter-oshi')); return; }
        const toggleTagBtn = e.target.closest('[data-toggle-tag]');
        if (toggleTagBtn) { togglePresetTag(toggleTagBtn.getAttribute('data-toggle-tag')); return; }
        const filterTagBtn = e.target.closest('[data-filter-tag]');
        if (filterTagBtn) { filterByTagPill(filterTagBtn.getAttribute('data-filter-tag')); return; }
        const removeOshiBtn = e.target.closest('[data-remove-oshi]');
        if (removeOshiBtn) { removeSelectedOshi(removeOshiBtn.getAttribute('data-remove-oshi')); return; }
        const likeBtn = e.target.closest('[data-like-id]');
        if (likeBtn) { toggleLike(likeBtn.getAttribute('data-like-id')); return; }
        const reportBtn = e.target.closest('[data-report-id]');
        if (reportBtn) { reportPost(reportBtn.getAttribute('data-report-id')); return; }
        const toggleThreadBtn = e.target.closest('[data-toggle-thread-id]');
        if (toggleThreadBtn) { toggleReplyThread(toggleThreadBtn.getAttribute('data-toggle-thread-id')); return; }
        const replyBtn = e.target.closest('[data-reply-id]');
        if (replyBtn) { setReply(replyBtn.getAttribute('data-reply-id')); return; }
        const jumpBtn = e.target.closest('[data-jump-id]');
        if (jumpBtn) { e.preventDefault(); hideReplyPreview(); jumpToPost(jumpBtn.getAttribute('data-jump-id')); return; }
        const catBtn = e.target.closest('[data-cat]');
        if (catBtn) { selectCategory(catBtn.getAttribute('data-cat')); return; }
        const pageBtn = e.target.closest('[data-page]');
        if (pageBtn) { changePage(Number(pageBtn.getAttribute('data-page'))); return; }
        const spoilerSpan = e.target.closest('[data-inline-spoiler]');
        if (spoilerSpan) { spoilerSpan.classList.toggle('revealed'); return; }
        const zoomImg = e.target.closest('[data-zoom-img]');
        if (zoomImg) { openLightbox(zoomImg.src); }
    });

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
        const swCode = `
            self.addEventListener('install', (e) => self.skipWaiting());
            self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
            self.addEventListener('fetch', (e) => e.respondWith(fetch(e.request)));
        `;
        const swBlob = new Blob([swCode], { type: 'application/javascript' });
        navigator.serviceWorker.register(URL.createObjectURL(swBlob)).catch(() => {});
    }

    initFirebaseOrLocal();
});
