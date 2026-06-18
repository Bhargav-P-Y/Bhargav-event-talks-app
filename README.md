# BigQuery Release Insights & Tweet Composer

A sleek, modern web application built with Python Flask and vanilla HTML, CSS (glassmorphism dark-theme), and JavaScript that pulls the latest BigQuery release notes and allows you to select any note to compose and post a tweet to X (Twitter).

## Features

- **Automatic Live Parser**: Fetches the XML feed from Google Cloud's official BigQuery release notes.
- **Granular Updates**: Splits entries by section (`Feature`, `Announcement`, `Issue`, `Deprecated`) so you can select and tweet specific updates rather than the whole day's combined feed.
- **Smart Tweet Composer**: 
  - Automatically drafts a structured tweet fitting the 280-character limit.
  - Live character counts (turns amber on warning (>250 chars), red on danger (>280 chars)).
  - Native "Tweet on X" button linking to Twitter Intent.
  - Copy-to-clipboard shortcut.
- **Dynamic Live Search**: Filter cards instantly by type or search keywords.
- **Intelligent Caching**: In-memory caching minimizes hitting external network feeds on every refresh, with a bypass mechanism via the "Refresh Feed" button.

## Directory Structure

```
bq-releases-notes/
├── app.py                  # Python Flask server (feed fetcher, parser & cache manager)
├── requirements.txt        # Backend dependencies
├── templates/
│   └── index.html          # Main HTML layout
└── static/
    ├── css/
    │   └── style.css       # Custom glassmorphic dark theme styling
    └── js/
        └── app.js          # App state, filters, characters counter & sharing link generator
```

## Running the Application

1. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **Launch the Server**:
   ```bash
   python app.py
   ```

3. **Open the Application**:
   Open your browser and navigate to `http://127.0.0.1:5000`.
