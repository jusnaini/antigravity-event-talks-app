# BigQuery Release Notes Dashboard

A modern, high-aesthetic web dashboard built using **Python Flask** and plain vanilla **HTML, CSS, and JavaScript** that parses, aggregates, and organizes Google Cloud BigQuery release notes. It provides advanced search filtering and a custom Tweet composer to share updates on X/Twitter.

---

## 🚀 Key Features

* **Granular Feed Parsing:** Unlike basic readers that bundle daily updates, this app splits individual sub-sections (e.g. `Feature`, `Issue`, `Deprecation`) within each release day into standalone cards.
* **Intelligent caching:** Fetches and caches the XML feed locally in `cache.json` for 1 hour to optimize performance and prevent rate-limiting. A manual **Fetch Latest Notes** force-refresh button is available to bypass the cache.
* **Dev-Portal Aesthetics:** Beautiful dark-themed interface built using glassmorphism, responsive CSS flex grids, active sidebar statistics, and custom SVG icons.
* **Sleek Tweet Composer:** Compose and preview tweets using prefilled templates (**Standard**, **Concise**, **Highlights**). Features a custom SVG progress ring to track X's 280-character limit dynamically.

---

## 🛠️ Tech Stack

* **Backend:** Python 3.9+, Flask, BeautifulSoup4, XML ElementTree
* **Frontend:** HTML5, CSS3 (Vanilla), JavaScript (Vanilla ES6)
* **API Feed:** [BigQuery Release Notes XML Feed](https://docs.cloud.google.com/feeds/bigquery-release-notes.xml)

---

## 📦 Directory Structure

```text
bq-release-notes/
├── app.py              # Flask backend server & XML parser
├── cache.json          # Cached feed data (local only)
├── templates/
│   └── index.html      # Front-end layout structures
├── static/
│   ├── style.css       # Core styling & glassmorphic themes
│   └── script.js       # Dynamic search, filtering, and modal composers
├── .gitignore          # Excluded system files & virtual environments
└── README.md           # Project documentation
```

---

## 🏃 Local Setup & Run

### 1. Clone & Navigate
```bash
git clone https://github.com/jusnaini/antigravity-event-talks-app.git
cd antigravity-event-talks-app
```

### 2. Configure Virtual Environment & Install Dependencies
```bash
# Create virtual env
python3 -m venv venv

# Activate virtual env
source venv/bin/activate

# Install dependencies
pip install flask requests beautifulsoup4
```

### 3. Start the Server
```bash
python app.py
```
The server will run on port `8080`. Open **[http://127.0.0.1:8080](http://127.0.0.1:8080)** in your browser.
