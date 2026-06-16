// State Management
let allUpdates = [];
let filteredUpdates = [];
let currentCategory = 'all';
let searchQuery = '';
let currentSort = 'newest';
let selectedUpdateForTweet = null;

// DOM Elements
const btnRefresh = document.getElementById('btn-refresh');
const lastUpdatedTime = document.getElementById('last-updated-time');
const searchInput = document.getElementById('search-input');
const btnClearSearch = document.getElementById('btn-clear-search');
const categoryFilters = document.getElementById('category-filters');
const sortSelect = document.getElementById('sort-select');
const loadingIndicator = document.getElementById('loading-indicator');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const btnRetry = document.getElementById('btn-retry');
const emptyState = document.getElementById('empty-state');
const btnResetFilters = document.getElementById('btn-reset-filters');
const updatesFeed = document.getElementById('updates-feed');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const tweetCategoryBadge = document.getElementById('tweet-category-badge');
const tweetDateText = document.getElementById('tweet-date-text');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountSpan = document.getElementById('char-count');
const tweetLengthWarning = document.getElementById('tweet-length-warning');
const btnCopyTweet = document.getElementById('btn-copy-tweet');
const btnPublishTweet = document.getElementById('btn-publish-tweet');

// Toast Elements
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh & Retry
    btnRefresh.addEventListener('click', () => fetchReleaseNotes(true));
    btnRetry.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search
    searchInput.addEventListener('input', handleSearch);
    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        btnClearSearch.style.display = 'none';
        handleSearch();
    });

    // Category Filter Pills
    categoryFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        
        // Update active class
        document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        
        currentCategory = pill.dataset.category;
        applyFiltersAndSort();
    });

    // Sort Select
    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        applyFiltersAndSort();
    });

    // Reset Filters Button (Empty State)
    btnResetFilters.addEventListener('click', resetSearchAndFilters);

    // Modal Close
    btnCloseModal.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });

    // Tweet Character Counter
    tweetTextarea.addEventListener('input', updateTweetCharacterCount);

    // Modal Action Buttons
    btnCopyTweet.addEventListener('click', copyTweetText);
    btnPublishTweet.addEventListener('click', publishTweet);
}

// Fetch Release Notes from API
async function fetchReleaseNotes(refresh = false) {
    showLoading();
    try {
        const url = `/api/release-notes${refresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        
        // Update last fetched timestamp
        if (result.last_fetched) {
            // Format timestamp nicely
            lastUpdatedTime.textContent = formatFetchedTime(result.last_fetched);
        } else {
            lastUpdatedTime.textContent = 'Just now';
        }

        // Process and flatten updates
        allUpdates = [];
        if (result.data && Array.isArray(result.data)) {
            result.data.forEach(entry => {
                if (entry.updates && Array.isArray(entry.updates)) {
                    entry.updates.forEach((update, index) => {
                        allUpdates.push({
                            id: `${entry.date.replace(/\s+/g, '-')}-${index}`,
                            date: entry.date,
                            rawDate: new Date(entry.updated || entry.date),
                            link: entry.link,
                            type: update.type,
                            html: update.html,
                            text: update.text
                        });
                    });
                }
            });
        }
        
        // Show success toast on manual refresh
        if (refresh) {
            showToast('Feed refreshed successfully!');
        }

        applyFiltersAndSort();
    } catch (err) {
        console.error('Error fetching release notes:', err);
        showError(err.message || 'Could not fetch data from the server.');
    }
}

// Format fetched time for human readability
function formatFetchedTime(timeStr) {
    try {
        // Expecting "YYYY-MM-DD HH:MM:SS"
        const parts = timeStr.split(' ');
        const dateParts = parts[0].split('-');
        const timeParts = parts[1].split(':');
        const d = new Date(dateParts[0], dateParts[1] - 1, dateParts[2], timeParts[0], timeParts[1], timeParts[2]);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (' + d.toLocaleDateString() + ')';
    } catch(e) {
        return timeStr;
    }
}

// Show/Hide States
function showLoading() {
    loadingIndicator.style.display = 'flex';
    updatesFeed.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    btnRefresh.classList.add('loading');
}

function showError(msg) {
    loadingIndicator.style.display = 'none';
    updatesFeed.style.display = 'none';
    errorState.style.display = 'block';
    emptyState.style.display = 'none';
    errorMessage.textContent = msg;
    btnRefresh.classList.remove('loading');
}

// Handle Search Query Input
function handleSearch() {
    searchQuery = searchInput.value.trim().toLowerCase();
    btnClearSearch.style.display = searchQuery ? 'block' : 'none';
    applyFiltersAndSort();
}

// Reset all search and filters
function resetSearchAndFilters() {
    searchInput.value = '';
    btnClearSearch.style.display = 'none';
    searchQuery = '';
    currentCategory = 'all';
    
    document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
    document.querySelector('.filter-pill[data-category="all"]').classList.add('active');
    
    applyFiltersAndSort();
}

// Filter, Sort and Render Updates
function applyFiltersAndSort() {
    // 1. Filter by category
    filteredUpdates = allUpdates.filter(update => {
        if (currentCategory === 'all') return true;
        return update.type.toLowerCase() === currentCategory.toLowerCase();
    });

    // 2. Filter by search query
    if (searchQuery) {
        filteredUpdates = filteredUpdates.filter(update => {
            return update.text.toLowerCase().includes(searchQuery) || 
                   update.type.toLowerCase().includes(searchQuery) ||
                   update.date.toLowerCase().includes(searchQuery);
        });
    }

    // 3. Sort updates
    filteredUpdates.sort((a, b) => {
        const dateA = a.rawDate;
        const dateB = b.rawDate;
        if (currentSort === 'newest') {
            return dateB - dateA;
        } else {
            return dateA - dateB;
        }
    });

    // 4. Render UI
    renderUpdates();
}

// Render the updates timeline
function renderUpdates() {
    loadingIndicator.style.display = 'none';
    btnRefresh.classList.remove('loading');
    
    if (filteredUpdates.length === 0) {
        updatesFeed.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    updatesFeed.style.display = 'flex';
    updatesFeed.innerHTML = '';

    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = 'release-card';
        card.style.setProperty('--card-accent', getCategoryColor(update.type));
        
        // Create custom badge type and icon
        const iconClass = getCategoryIcon(update.type);
        const lowerType = update.type.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header-row">
                <div class="card-meta">
                    <span class="badge ${lowerType}">
                        <i class="${iconClass}"></i> ${update.type}
                    </span>
                    <span class="card-date">${update.date}</span>
                </div>
                <div class="card-actions-top">
                    <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="btn-icon" title="View official release notes anchor" aria-label="Original notes link">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </div>
            </div>
            
            <div class="card-content">
                ${update.html}
            </div>
            
            <div class="card-footer">
                <button class="btn-secondary btn-copy" data-id="${update.id}">
                    <i class="fa-regular fa-copy"></i> Copy Note
                </button>
                <button class="btn-primary btn-tweet-action btn-tweet" data-id="${update.id}">
                    <i class="fa-brands fa-x-twitter"></i> Tweet Note
                </button>
            </div>
        `;
        
        updatesFeed.appendChild(card);
    });

    // Add event listeners to copy and tweet buttons inside cards
    document.querySelectorAll('.btn-copy').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            const update = allUpdates.find(u => u.id === id);
            if (update) copyCardText(update);
        });
    });

    document.querySelectorAll('.btn-tweet').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            const update = allUpdates.find(u => u.id === id);
            if (update) openTweetModal(update);
        });
    });
}

// Helpers for Icons and Colors
function getCategoryColor(type) {
    const rootStyles = getComputedStyle(document.documentElement);
    switch (type.toLowerCase()) {
        case 'feature': return rootStyles.getPropertyValue('--clr-feature').trim();
        case 'announcement': return rootStyles.getPropertyValue('--clr-announcement').trim();
        case 'breaking': return rootStyles.getPropertyValue('--clr-breaking').trim();
        case 'issue': return rootStyles.getPropertyValue('--clr-issue').trim();
        case 'change': return rootStyles.getPropertyValue('--clr-change').trim();
        default: return rootStyles.getPropertyValue('--clr-general').trim();
    }
}

function getCategoryIcon(type) {
    switch (type.toLowerCase()) {
        case 'feature': return 'fa-solid fa-star';
        case 'announcement': return 'fa-solid fa-bullhorn';
        case 'breaking': return 'fa-solid fa-triangle-exclamation';
        case 'issue': return 'fa-solid fa-bug';
        case 'change': return 'fa-solid fa-code-compare';
        default: return 'fa-solid fa-note-sticky';
    }
}

// Copy plain text content of release notes card
function copyCardText(update) {
    const formattedText = `BigQuery Release Note (${update.date}) - [${update.type}]:\n\n${update.text}\n\nRead more at: ${update.link}`;
    navigator.clipboard.writeText(formattedText)
        .then(() => showToast('Note copied to clipboard!'))
        .catch(err => {
            console.error('Could not copy text: ', err);
            showToast('Failed to copy text', true);
        });
}

// Show toast notification
let toastTimeout;
function showToast(message, isError = false) {
    clearTimeout(toastTimeout);
    toastMessage.textContent = message;
    
    if (isError) {
        toast.style.borderColor = 'var(--clr-breaking)';
        toast.querySelector('.toast-icon').className = 'fa-solid fa-circle-xmark toast-icon';
        toast.querySelector('.toast-icon').style.color = 'var(--clr-breaking)';
    } else {
        toast.style.borderColor = 'var(--brand-primary)';
        toast.querySelector('.toast-icon').className = 'fa-solid fa-circle-check toast-icon';
        toast.querySelector('.toast-icon').style.color = 'var(--clr-change)';
    }
    
    toast.style.display = 'flex';
    // Small delay to trigger transition
    setTimeout(() => toast.classList.add('show'), 10);
    
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => { toast.style.display = 'none'; }, 400);
    }, 3000);
}

// Generate X/Twitter Compliant pre-filled text
// URL in Twitter counts as 23 characters regardless of length
function generateTweetDraft(update) {
    const typeLabel = update.type !== 'General' ? `${update.type}: ` : '';
    const hashtags = "\n#BigQuery #GoogleCloud";
    const linkText = `\nRead more: ${update.link}`;
    
    // Core layout
    const prefix = `BigQuery ${typeLabel}(${update.date}):\n`;
    const suffix = `\n\nRead more: ${update.link}${hashtags}`;
    
    const urlLengthForTwitter = 23;
    const suffixWithoutLink = `\n\nRead more: ${hashtags}`;
    const overhead = prefix.length + suffixWithoutLink.length + urlLengthForTwitter;
    
    const maxDescLength = 280 - overhead - 4; // 4 characters safety buffer/ellipsis
    
    let descText = update.text.replace(/\s+/g, ' ').trim();
    
    if (descText.length > maxDescLength) {
        descText = descText.substring(0, maxDescLength) + "...";
    }
    
    return `${prefix}${descText}${suffix}`;
}

// Tweet Modal Operations
function openTweetModal(update) {
    selectedUpdateForTweet = update;
    
    // Set badge classes
    tweetCategoryBadge.className = `badge ${update.type.toLowerCase()}`;
    tweetCategoryBadge.innerHTML = `<i class="${getCategoryIcon(update.type)}"></i> ${update.type}`;
    tweetCategoryBadge.style.background = getCategoryColor(update.type) + '1f'; // 12% opacity in hex
    tweetCategoryBadge.style.color = getCategoryColor(update.type);
    
    tweetDateText.textContent = update.date;
    
    // Generate prefilled text
    const draftText = generateTweetDraft(update);
    tweetTextarea.value = draftText;
    
    // Open modal
    tweetModal.style.display = 'flex';
    setTimeout(() => {
        tweetModal.classList.add('open');
        tweetTextarea.focus();
        updateTweetCharacterCount();
    }, 10);
}

function closeTweetModal() {
    tweetModal.classList.remove('open');
    setTimeout(() => {
        tweetModal.style.display = 'none';
        selectedUpdateForTweet = null;
    }, 300);
}

// Calculate Twitter count: URLs count as 23 characters
function calculateTwitterChars(text) {
    // URL matching regex
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = text.match(urlRegex) || [];
    
    let textWithoutUrls = text.replace(urlRegex, '');
    let characterCount = textWithoutUrls.length + (urls.length * 23);
    
    return characterCount;
}

function updateTweetCharacterCount() {
    const text = tweetTextarea.value;
    const charCount = calculateTwitterChars(text);
    
    charCountSpan.textContent = charCount;
    
    // Color character counter and warn if too long
    charCountSpan.className = '';
    if (charCount > 280) {
        charCountSpan.classList.add('danger');
        tweetLengthWarning.style.display = 'flex';
        btnPublishTweet.disabled = true;
        btnPublishTweet.style.opacity = '0.5';
        btnPublishTweet.style.cursor = 'not-allowed';
    } else {
        if (charCount > 250) {
            charCountSpan.classList.add('warning');
        }
        tweetLengthWarning.style.display = 'none';
        btnPublishTweet.disabled = false;
        btnPublishTweet.style.opacity = '1';
        btnPublishTweet.style.cursor = 'pointer';
    }
}

// Copy edited tweet text to clipboard
function copyTweetText() {
    const text = tweetTextarea.value;
    navigator.clipboard.writeText(text)
        .then(() => showToast('Tweet text copied!'))
        .catch(err => {
            console.error('Failed to copy: ', err);
            showToast('Failed to copy text', true);
        });
}

// Publish Tweet via Twitter Web Intent URL
function publishTweet() {
    const text = tweetTextarea.value;
    const charCount = calculateTwitterChars(text);
    
    if (charCount > 280) {
        showToast('Tweet exceeds character limit!', true);
        return;
    }
    
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(xUrl, '_blank', 'width=550,height=420,left=300,top=200');
    closeTweetModal();
}
