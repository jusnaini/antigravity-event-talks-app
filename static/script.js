let releaseNotes = [];
let activeCategoryFilter = 'all';
let currentTweetEntry = null;
let currentTweetTemplate = 'standard';

// Progress ring setup
const ringCircle = document.getElementById('char-progress');
const radius = ringCircle.r.baseVal.value;
const circumference = radius * 2 * Math.PI;

ringCircle.style.strokeDasharray = `${circumference} ${circumference}`;
ringCircle.style.strokeDashoffset = circumference;

document.addEventListener('DOMContentLoaded', () => {
    // Initial load
    fetchReleaseNotes();

    // Event Listeners
    document.getElementById('btn-refresh').addEventListener('click', () => fetchReleaseNotes(true));
    document.getElementById('search-input').addEventListener('input', handleFilterChange);
    document.getElementById('type-filter').addEventListener('change', handleFilterChange);
    document.getElementById('sort-order').addEventListener('change', handleFilterChange);
    
    // Sidebar stat card filters
    document.querySelectorAll('.stat-card').forEach(card => {
        card.addEventListener('click', (e) => {
            const filterValue = card.getAttribute('data-filter');
            
            // Set active class on sidebar cards
            document.querySelectorAll('.stat-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            
            // Update type select dropdown to match
            const typeFilter = document.getElementById('type-filter');
            if (filterValue === 'all') {
                typeFilter.value = 'all';
            } else if (filterValue === 'feature') {
                typeFilter.value = 'Feature';
            } else if (filterValue === 'issue') {
                typeFilter.value = 'Issue';
            } else {
                typeFilter.value = 'other';
            }
            
            activeCategoryFilter = filterValue;
            filterAndRender();
        });
    });

    // Modal Close
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('btn-tweet-cancel').addEventListener('click', closeModal);
    document.getElementById('tweet-modal').addEventListener('click', (e) => {
        if (e.target.id === 'tweet-modal') closeModal();
    });

    // Tweet templates
    document.getElementById('btn-tmpl-standard').addEventListener('click', () => setTweetTemplate('standard'));
    document.getElementById('btn-tmpl-minimal').addEventListener('click', () => setTweetTemplate('minimal'));
    document.getElementById('btn-tmpl-promo').addEventListener('click', () => setTweetTemplate('promo'));

    // Textarea character count
    const textarea = document.getElementById('tweet-textarea');
    textarea.addEventListener('input', updateCharCount);

    // Tweet Submit
    document.getElementById('btn-tweet-submit').addEventListener('click', executeTweet);
});

// Fetch release notes from API
async function fetchReleaseNotes(forceRefresh = false) {
    const refreshBtn = document.getElementById('btn-refresh');
    const loadingSpinner = document.getElementById('loading-spinner');
    
    // UI state loading
    refreshBtn.classList.add('loading');
    refreshBtn.disabled = true;
    loadingSpinner.style.display = 'flex';
    document.getElementById('feed-container').style.opacity = '0.5';

    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.success) {
            releaseNotes = data.entries;
            
            // Update Stats
            updateStatsWidget(releaseNotes);
            
            // Render Feed
            filterAndRender();
            
            // Update Synced time
            const now = new Date();
            document.getElementById('last-updated-time').textContent = `Last Synced: ${now.toLocaleTimeString()}`;
            
            if (forceRefresh) {
                showToast('Successfully updated feed with latest release notes!', 'success');
            }
        } else {
            console.error(data.error);
            showToast(`Error: ${data.error || 'Failed to fetch release notes'}`, 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Network error: Could not reach the release notes server.', 'error');
    } finally {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
        loadingSpinner.style.display = 'none';
        document.getElementById('feed-container').style.opacity = '1';
    }
}

// Update statistics sidebar widgets
function updateStatsWidget(notes) {
    const total = notes.length;
    const features = notes.filter(n => n.type === 'Feature').length;
    const issues = notes.filter(n => n.type === 'Issue').length;
    const others = total - features - issues;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-features').textContent = features;
    document.getElementById('stat-issues').textContent = issues;
    document.getElementById('stat-others').textContent = others;
}

// Filter and render release notes
function handleFilterChange() {
    // If user changed select inputs, keep sidebar card selection state synchronized
    const typeValue = document.getElementById('type-filter').value;
    document.querySelectorAll('.stat-card').forEach(card => card.classList.remove('active'));
    
    if (typeValue === 'all') {
        document.querySelector('[data-filter="all"]').classList.add('active');
        activeCategoryFilter = 'all';
    } else if (typeValue === 'Feature') {
        document.querySelector('[data-filter="feature"]').classList.add('active');
        activeCategoryFilter = 'feature';
    } else if (typeValue === 'Issue') {
        document.querySelector('[data-filter="issue"]').classList.add('active');
        activeCategoryFilter = 'issue';
    } else {
        document.querySelector('[data-filter="other"]').classList.add('active');
        activeCategoryFilter = 'other';
    }

    filterAndRender();
}

function filterAndRender() {
    const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();
    const typeFilter = document.getElementById('type-filter').value;
    const sortOrder = document.getElementById('sort-order').value;

    let filtered = [...releaseNotes];

    // Filter by type
    if (typeFilter !== 'all') {
        if (typeFilter === 'other') {
            filtered = filtered.filter(n => n.type !== 'Feature' && n.type !== 'Issue');
        } else {
            filtered = filtered.filter(n => n.type === typeFilter);
        }
    }

    // Filter by search query
    if (searchQuery) {
        filtered = filtered.filter(n => 
            n.content_text.toLowerCase().includes(searchQuery) ||
            n.date.toLowerCase().includes(searchQuery) ||
            n.type.toLowerCase().includes(searchQuery)
        );
    }

    // Sort entries
    filtered.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    renderFeed(filtered);
}

function renderFeed(notes) {
    const container = document.getElementById('feed-container');
    const emptyState = document.getElementById('empty-state');
    container.innerHTML = '';

    if (notes.length === 0) {
        emptyState.style.display = 'flex';
        return;
    }

    emptyState.style.display = 'none';

    notes.forEach(note => {
        const card = document.createElement('article');
        card.className = 'feed-card';
        card.setAttribute('data-id', note.id);

        // Map tag styles
        let badgeClass = 'badge-other';
        if (note.type === 'Feature') badgeClass = 'badge-feature';
        else if (note.type === 'Issue') badgeClass = 'badge-issue';
        else if (note.type === 'Deprecation') badgeClass = 'badge-deprecation';

        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge ${badgeClass}">${note.type}</span>
                    <span class="card-date">${note.date}</span>
                </div>
                <button class="btn-tweet" onclick="openTweetComposer('${note.id}')">
                    <svg class="tweet-icon" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    Tweet
                </button>
            </div>
            <div class="card-content">
                ${note.content_html}
            </div>
            <div class="card-footer">
                ${note.url ? `<a href="${note.url}" target="_blank" rel="noopener noreferrer" class="card-link">
                    View official release notes 
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>
                    </svg>
                </a>` : ''}
            </div>
        `;

        container.appendChild(card);
    });
}

// Tweet Composer Modal Management
function openTweetComposer(itemId) {
    const note = releaseNotes.find(n => n.id === itemId);
    if (!note) return;

    currentTweetEntry = note;
    currentTweetTemplate = 'standard';
    
    // Toggle active template button style
    document.querySelectorAll('.tweet-template-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('btn-tmpl-standard').classList.add('active');

    // Populate textarea
    generateTweetText();
    
    // Show Modal
    const modal = document.getElementById('tweet-modal');
    modal.classList.add('active');
    
    // Update char counter
    updateCharCount();
}

function closeModal() {
    document.getElementById('tweet-modal').classList.remove('active');
    currentTweetEntry = null;
}

function setTweetTemplate(templateName) {
    currentTweetTemplate = templateName;
    document.querySelectorAll('.tweet-template-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`btn-tmpl-${templateName}`).classList.add('active');
    
    generateTweetText();
    updateCharCount();
}

function generateTweetText() {
    if (!currentTweetEntry) return;

    const textarea = document.getElementById('tweet-textarea');
    const { date, type, content_text, url } = currentTweetEntry;
    
    // Simple helper to truncate description text
    const maxDescLen = 140;
    let desc = content_text;
    if (desc.length > maxDescLen) {
        desc = desc.substring(0, maxDescLen - 3) + '...';
    }

    let tweetText = '';
    if (currentTweetTemplate === 'standard') {
        tweetText = `BigQuery Update [${type}] (${date}):\n\n"${desc}"\n\nDetails: ${url || 'https://cloud.google.com/bigquery'} #GCP #BigQuery`;
    } else if (currentTweetTemplate === 'minimal') {
        tweetText = `New #BigQuery update [${type}]:\n"${desc}"\nRead more: ${url || 'https://cloud.google.com/bigquery'}`;
    } else if (currentTweetTemplate === 'promo') {
        tweetText = `📢 Google Cloud BigQuery Release Note! \n\n🔹 Type: ${type}\n🔹 Date: ${date}\n📝: ${desc}\n\n🔗 ${url || 'https://cloud.google.com/bigquery'} #GoogleCloud`;
    }

    textarea.value = tweetText;
}

function updateCharCount() {
    const textarea = document.getElementById('tweet-textarea');
    const charCountEl = document.getElementById('char-count');
    const submitBtn = document.getElementById('btn-tweet-submit');
    
    const count = textarea.value.length;
    const remaining = 280 - count;
    
    charCountEl.textContent = remaining;

    // UI Feedback styling
    charCountEl.classList.remove('warning', 'danger');
    if (remaining <= 40 && remaining > 0) {
        charCountEl.classList.add('warning');
    } else if (remaining <= 0) {
        charCountEl.classList.add('danger');
    }

    // Update SVG progress ring
    setProgress(count);

    // Disable post button if text is too long or empty
    if (remaining < 0 || count === 0) {
        submitBtn.disabled = true;
    } else {
        submitBtn.disabled = false;
    }
}

function setProgress(charCount) {
    const percent = Math.min((charCount / 280) * 100, 100);
    const offset = circumference - (percent / 100) * circumference;
    ringCircle.style.strokeDashoffset = offset;
    
    // Progress Ring color transition
    if (charCount > 280) {
        ringCircle.style.stroke = 'var(--accent-red)';
    } else if (charCount > 240) {
        ringCircle.style.stroke = 'var(--accent-orange)';
    } else {
        ringCircle.style.stroke = 'var(--accent-blue)';
    }
}

function executeTweet() {
    const text = document.getElementById('tweet-textarea').value;
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    
    window.open(shareUrl, '_blank', 'width=550,height=420');
    
    showToast('Redirected to Twitter/X to publish your tweet!', 'success');
    closeModal();
}

// Toast Notifications
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = `
        <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
        </svg>
    `;
    if (type === 'error') {
        icon = `
            <svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
        `;
    }

    toast.innerHTML = `
        ${icon}
        <span>${message}</span>
    `;

    container.appendChild(toast);

    // Auto-remove toast after 4s
    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 4000);
}
