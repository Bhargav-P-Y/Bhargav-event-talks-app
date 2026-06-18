// Application State
let appState = {
    releases: [],
    filteredReleases: [],
    selectedRelease: null,
    currentFilter: 'all',
    searchQuery: '',
    lastUpdated: null
};

// DOM Elements
const totalCountEl = document.getElementById('total-count');
const featureCountEl = document.getElementById('feature-count');
const statusIndicator = document.getElementById('status-indicator');
const lastUpdatedText = document.getElementById('last-updated-text');
const refreshBtn = document.getElementById('refresh-btn');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const feedContainer = document.getElementById('feed-container');

// Composer DOM Elements
const composerEmpty = document.getElementById('composer-empty');
const composerActive = document.getElementById('composer-active');
const composerBadge = document.getElementById('composer-badge');
const composerDate = document.getElementById('composer-date');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountEl = document.getElementById('char-count');
const resetTweetBtn = document.getElementById('reset-tweet-btn');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const tweetShareBtn = document.getElementById('tweet-share-btn');
const toastContainer = document.getElementById('toast-container');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Setup Events
function setupEventListeners() {
    // Refresh click
    refreshBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Search input live filtering
    searchInput.addEventListener('input', (e) => {
        appState.searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = appState.searchQuery ? 'block' : 'none';
        applyFilters();
    });

    // Clear search
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        appState.searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
        searchInput.focus();
    });

    // Filter pills
    document.querySelectorAll('.filter-pills-container .pill').forEach(pill => {
        pill.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-pills-container .pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            appState.currentFilter = pill.getAttribute('data-type');
            applyFilters();
        });
    });

    // Live character counting in composer
    tweetTextarea.addEventListener('input', () => {
        updateCharCount();
    });

    // Reset tweet draft
    resetTweetBtn.addEventListener('click', () => {
        if (appState.selectedRelease) {
            const defaultText = getDefaultTweetText(appState.selectedRelease);
            tweetTextarea.value = defaultText;
            updateCharCount();
            showToast('Draft reset to default template', 'success');
        }
    });

    // Copy to clipboard
    copyTweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Tweet copied to clipboard!', 'success');
        }).catch(err => {
            showToast('Failed to copy text', 'error');
            console.error('Clipboard copy failed: ', err);
        });
    });

    // Tweet share button click check
    tweetShareBtn.addEventListener('click', (e) => {
        const text = tweetTextarea.value;
        if (text.length > 280) {
            e.preventDefault();
            showToast('Tweet exceeds the 280 character limit!', 'error');
            return;
        }
    });
}

// Fetch releases from Backend API
async function fetchReleases(forceRefresh = false) {
    toggleLoading(true);
    let url = '/api/releases';
    if (forceRefresh) {
        url += '?refresh=true';
    }

    try {
        const response = await fetch(url);
        const result = await response.json();

        if (result.success) {
            appState.releases = result.data;
            appState.lastUpdated = new Date(result.last_updated * 1000);
            
            // Render UI
            updateStats();
            applyFilters();
            updateLastUpdatedTime();
            
            if (forceRefresh) {
                showToast('Release notes successfully refreshed!', 'success');
            }
        } else {
            showToast(result.error || 'Failed to fetch release notes', 'error');
            renderErrorState(result.error || 'Unknown error occurred while fetching updates.');
        }
    } catch (error) {
        console.error('API Error:', error);
        showToast('Network error: Could not load release notes', 'error');
        renderErrorState('A network error occurred. Please check if the backend server is running and try again.');
    } finally {
        toggleLoading(false);
    }
}

// Show/Hide spinner and loaders
function toggleLoading(isLoading) {
    if (isLoading) {
        refreshBtn.disabled = true;
        refreshBtn.classList.add('loading');
        statusIndicator.className = 'status-dot syncing';
        
        // Render skeletons
        feedContainer.innerHTML = `
            <div class="skeleton-loader">
                <div class="skeleton-card"></div>
                <div class="skeleton-card"></div>
                <div class="skeleton-card"></div>
            </div>
        `;
    } else {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove('loading');
        statusIndicator.className = 'status-dot online';
    }
}

// Update Last Updated Timestamp text
function updateLastUpdatedTime() {
    if (appState.lastUpdated) {
        const timeStr = appState.lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        lastUpdatedText.textContent = `Last fetched: ${timeStr}`;
    }
}

// Update counts at top header
function updateStats() {
    totalCountEl.textContent = appState.releases.length;
    const featuresCount = appState.releases.filter(r => r.type.toLowerCase() === 'feature').length;
    featureCountEl.textContent = featuresCount;
}

// Filter and Search logic combined
function applyFilters() {
    appState.filteredReleases = appState.releases.filter(release => {
        // 1. Type Pill Filter
        const matchesType = appState.currentFilter === 'all' || 
            release.type.toLowerCase() === appState.currentFilter.toLowerCase();
            
        // 2. Search Text Filter (checks type, date, and text content)
        const textContent = `${release.type} ${release.date} ${release.text}`.toLowerCase();
        const matchesSearch = !appState.searchQuery || textContent.includes(appState.searchQuery);
        
        return matchesType && matchesSearch;
    });

    renderFeed();
}

// Render the feed cards
function renderFeed() {
    if (appState.filteredReleases.length === 0) {
        feedContainer.innerHTML = `
            <div class="no-results-state">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" style="margin-bottom: 1rem; opacity: 0.5;">
                    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <h3>No updates found</h3>
                <p>Try resetting filters or changing your search criteria.</p>
            </div>
        `;
        return;
    }

    feedContainer.innerHTML = '';
    
    appState.filteredReleases.forEach(release => {
        const isSelected = appState.selectedRelease && appState.selectedRelease.id === release.id;
        const card = document.createElement('div');
        card.className = `release-card${isSelected ? ' selected' : ''}`;
        card.dataset.id = release.id;
        
        const badgeClass = getBadgeClass(release.type);
        
        card.innerHTML = `
            <div class="card-header">
                <span class="badge ${badgeClass}">${release.type}</span>
                <span class="card-date">${release.date}</span>
            </div>
            <div class="card-body">
                ${release.html}
            </div>
            <div class="card-footer">
                <button class="card-action-btn">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    <span>${isSelected ? 'Selected' : 'Select to Tweet'}</span>
                </button>
            </div>
        `;
        
        // Add card click listener
        card.addEventListener('click', () => {
            selectRelease(release);
        });
        
        feedContainer.appendChild(card);
    });
}

// Render error state inside feed container
function renderErrorState(message) {
    feedContainer.innerHTML = `
        <div class="no-results-state" style="border-color: var(--type-issue-border); background: rgba(239, 68, 68, 0.03);">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--type-issue)" stroke-width="1.5" style="margin-bottom: 1rem;">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <h3 style="color: var(--type-issue)">Failed to Fetch Updates</h3>
            <p style="max-width: 500px; margin-bottom: 1rem;">${message}</p>
            <button class="btn btn-secondary btn-small" onclick="fetchReleases(true)">Retry Fetch</button>
        </div>
    `;
}

// Select a release card to populate Tweet Composer
function selectRelease(release) {
    appState.selectedRelease = release;
    
    // Toggle active state in list
    document.querySelectorAll('.release-card').forEach(card => {
        if (card.dataset.id === release.id) {
            card.classList.add('selected');
            card.querySelector('.card-action-btn span').textContent = 'Selected';
        } else {
            card.classList.remove('selected');
            card.querySelector('.card-action-btn span').textContent = 'Select to Tweet';
        }
    });

    // Populate Composer
    composerEmpty.style.display = 'none';
    composerActive.style.display = 'flex';
    
    // Header
    composerBadge.textContent = release.type;
    composerBadge.className = `badge ${getBadgeClass(release.type)}`;
    composerDate.textContent = release.date;
    
    // Draft tweet contents
    const defaultTweet = getDefaultTweetText(release);
    tweetTextarea.value = defaultTweet;
    
    updateCharCount();
}

// Smart Tweet generator that accounts for constraints
function getDefaultTweetText(release) {
    // Define base structure
    const prefix = `🚀 BigQuery ${release.type} (${release.date}):\n\n`;
    const hashtags = `\n\n#BigQuery #GoogleCloud`;
    const linkText = `\nDetails: ${release.link}`;
    
    const maxTextLen = 280 - prefix.length - linkText.length - hashtags.length;
    
    // Clean text (remove multiple newlines/whitespaces, handles tags beautifully)
    let bodyText = release.text;
    
    // Smart Truncate if exceeds
    if (bodyText.length > maxTextLen) {
        bodyText = bodyText.substring(0, maxTextLen - 3) + '...';
    }
    
    return `${prefix}${bodyText}${linkText}${hashtags}`;
}

// Update Character count & handle limits
function updateCharCount() {
    const text = tweetTextarea.value;
    const charLength = text.length;
    
    charCountEl.textContent = charLength;
    
    // Remove all classes first
    charCountEl.className = '';
    tweetShareBtn.classList.remove('disabled');
    
    if (charLength > 280) {
        charCountEl.classList.add('danger');
        tweetShareBtn.classList.add('disabled');
    } else if (charLength > 250) {
        charCountEl.classList.add('warning');
    }
    
    // Update X Share Link dynamically
    tweetShareBtn.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

// Get Badge styling class based on release type
function getBadgeClass(type) {
    const t = type.toLowerCase();
    if (t === 'feature') return 'badge-feature';
    if (t === 'announcement') return 'badge-announcement';
    if (t === 'issue') return 'badge-issue';
    if (t === 'deprecated') return 'badge-deprecated';
    return 'badge-update';
}

// Toast Alert System
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = type === 'success' 
        ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`
        : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
        
    toast.innerHTML = `
        ${icon}
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Remove toast after 3s complete animation
    setTimeout(() => {
        toast.remove();
    }, 3000);
}
