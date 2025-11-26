let searchHistory = JSON.parse(localStorage.getItem('searchHistory')) || [];
let currentTheme = localStorage.getItem('theme') || 'light';
let currentStats = JSON.parse(localStorage.getItem('searchStats')) || {
    totalSearches: 0,
    freeRequests: 100,
    lastSearch: null
};

document.addEventListener('DOMContentLoaded', function() {
    initializeTheme();
    updateHistoryDisplay();
    updateStatsDisplay();
    document.getElementById('searchInput').focus();
});

function initializeTheme() {
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateThemeToggle();
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('theme', currentTheme);
    updateThemeToggle();
}

function updateThemeToggle() {
    const themeIcon = document.querySelector('.theme-icon');
    const themeText = document.querySelector('.theme-text');
    
    if (currentTheme === 'dark') {
        themeIcon.textContent = '☀️';
        themeText.textContent = 'Light Mode';
    } else {
        themeIcon.textContent = '🌙';
        themeText.textContent = 'Dark Mode';
    }
}

function handleEnter(event) {
    if (event.key === 'Enter') {
        performSearch();
    }
}

async function performSearch() {
    const searchInput = document.getElementById('searchInput').value.trim();
    const resultsDiv = document.getElementById('resultsContent');
    const searchBtn = document.querySelector('.search-btn');
    
    if (!searchInput) {
        showNotification('Please enter a search query', 'error');
        return;
    }
    
    searchBtn.disabled = true;
    searchBtn.textContent = 'Searching...';
    
    resultsDiv.innerHTML = `
        <div class="result-card">
            <div class="empty-state">
                <div class="empty-icon">🕵️</div>
                <h3>Searching OSINT Databases</h3>
                <p>Query: "${searchInput}"</p>
                <div style="margin-top: 16px; font-size: 14px;">
                    Scanning multiple sources...
                </div>
            </div>
        </div>
    `;
    
    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                input: searchInput
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            resultsDiv.innerHTML = formatSearchResponse(data.api_response, searchInput);
            addToHistory(searchInput, data.api_response);
            updateSearchStats(data.api_response);
            showNotification('Search completed successfully', 'success');
        } else {
            resultsDiv.innerHTML = `
                <div class="result-card">
                    <div class="empty-state" style="color: var(--error-color);">
                        <div class="empty-icon">❌</div>
                        <h3>Search Error</h3>
                        <p>${data.error || 'Unknown error occurred'}</p>
                        <div style="margin-top: 16px; font-size: 14px;">
                            Query: "${searchInput}"
                        </div>
                    </div>
                </div>
            `;
            showNotification('Search failed', 'error');
        }
        
    } catch (error) {
        resultsDiv.innerHTML = `
            <div class="result-card">
                <div class="empty-state" style="color: var(--error-color);">
                    <div class="empty-icon">🔌</div>
                    <h3>Connection Error</h3>
                    <p>${error.message}</p>
                </div>
            </div>
        `;
        showNotification('Connection error', 'error');
    } finally {
        searchBtn.disabled = false;
        searchBtn.textContent = 'Search';
    }
}

function formatSearchResponse(apiResponse, searchInput) {
    const hasResults = apiResponse.NumOfResults > 0 && 
                      !apiResponse.List?.['No results found'];
    
    const freeRequests = apiResponse.free_requests_left ?? 'N/A';
    const searchTime = apiResponse['search time'] ?? 'N/A';
    const price = apiResponse.price ?? '0';
    
    let resultsHTML = '';
    
    if (hasResults) {
        Object.entries(apiResponse.List).forEach(([dbName, dbData]) => {
            resultsHTML += `
                <div class="result-card">
                    <div class="result-header">
                        <div class="result-title">📊 ${dbName}</div>
                        <div class="result-meta">
                            <span class="meta-item">📈 ${dbData.NumOfResults} results</span>
                        </div>
                    </div>
                    <div style="margin-bottom: 16px; color: var(--text-secondary); font-size: 14px;">
                        ${dbData.InfoLeak || 'No additional information'}
                    </div>
                    <div class="result-data">
${JSON.stringify(dbData.Data, null, 2)}
                    </div>
                </div>
            `;
        });
    } else {
        resultsHTML = `
            <div class="result-card">
                <div class="empty-state">
                    <div class="empty-icon">🔍</div>
                    <h3>No Results Found</h3>
                    <p>${apiResponse.List?.['No results found']?.InfoLeak || 'Try modifying your search query for better results.'}</p>
                    <div style="margin-top: 16px; font-size: 14px;">
                        Search: "${searchInput}"
                    </div>
                </div>
            </div>
        `;
    }
    
    return `
        <div class="result-card">
            <div class="result-header">
                <div class="result-title">🔍 Search Results</div>
                <div class="result-meta">
                    <span class="meta-item">🆓 ${freeRequests} free</span>
                    <span class="meta-item">⏱️ ${searchTime}s</span>
                    <span class="meta-item">💲 $${price}</span>
                </div>
            </div>
            ${resultsHTML}
        </div>
    `;
}

function downloadResults() {
    const resultsContent = document.getElementById('resultsContent').innerText;
    const searchInput = document.getElementById('searchInput').value.trim() || 'osint_search';
    
    const blob = new Blob([resultsContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    
    a.href = url;
    a.download = `osint_results_${searchInput}_${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('Results downloaded', 'success');
}

function clearResults() {
    document.getElementById('resultsContent').innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">🕵️</div>
            <h3>OSINT Search</h3>
            <p>Enter a search query to begin your investigation</p>
        </div>
    `;
    showNotification('Results cleared', 'info');
}

function addToHistory(query, response) {
    const historyItem = {
        query: query,
        timestamp: new Date().toLocaleString('en-US'),
        response: response,
        id: Date.now()
    };
    
    searchHistory.unshift(historyItem);
    searchHistory = searchHistory.slice(0, 15);
    localStorage.setItem('searchHistory', JSON.stringify(searchHistory));
    updateHistoryDisplay();
}

function updateHistoryDisplay() {
    const historyList = document.getElementById('historyList');
    
    if (searchHistory.length === 0) {
        historyList.innerHTML = `
            <div class="empty-state" style="padding: 40px 20px;">
                <div style="font-size: 24px; margin-bottom: 8px;">📚</div>
                <div>No search history</div>
            </div>
        `;
        return;
    }
    
    historyList.innerHTML = searchHistory.map(item => `
        <div class="history-item" onclick="loadFromHistory('${item.id}')">
            <div class="history-query" title="${item.query}">
                ${item.query.length > 25 ? item.query.substring(0, 25) + '...' : item.query}
            </div>
            <div class="history-time">${item.timestamp}</div>
        </div>
    `).join('');
}

function loadFromHistory(id) {
    const item = searchHistory.find(h => h.id == id);
    if (item) {
        document.getElementById('searchInput').value = item.query;
        document.getElementById('resultsContent').innerHTML = formatSearchResponse(item.response, item.query);
        showNotification('Search loaded from history', 'info');
    }
}

function clearHistory() {
    searchHistory = [];
    localStorage.removeItem('searchHistory');
    updateHistoryDisplay();
    showNotification('History cleared', 'info');
}

function updateSearchStats(apiResponse) {
    currentStats.totalSearches++;
    currentStats.freeRequests = apiResponse.free_requests_left ?? currentStats.freeRequests;
    currentStats.lastSearch = new Date().toLocaleDateString('en-US');
    
    localStorage.setItem('searchStats', JSON.stringify(currentStats));
    updateStatsDisplay();
}

function updateStatsDisplay() {
    document.getElementById('totalSearches').textContent = currentStats.totalSearches;
    document.getElementById('freeRequests').textContent = currentStats.freeRequests;
    document.getElementById('lastSearch').textContent = currentStats.lastSearch || 'Never';
}

function showNotification(message, type = 'info') {
    console.log(`${type.toUpperCase()}: ${message}`);
}

window.toggleTheme = toggleTheme;
window.performSearch = performSearch;
window.handleEnter = handleEnter;
window.downloadResults = downloadResults;
window.clearResults = clearResults;
window.clearHistory = clearHistory;
window.loadFromHistory = loadFromHistory;