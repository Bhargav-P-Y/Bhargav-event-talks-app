import urllib.request
import xml.etree.ElementTree as ET
import re
import time
from flask import Flask, render_template, jsonify, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
# Structure: { 'timestamp': float, 'data': list }
cache = {
    'timestamp': 0,
    'data': None
}
CACHE_DURATION = 600  # 10 minutes cache

def parse_release_notes():
    """Fetches and parses the BigQuery release notes XML feed."""
    req = urllib.request.Request(FEED_URL, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    with urllib.request.urlopen(req, timeout=10) as response:
        xml_data = response.read()

    # Parse XML
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = root.findall('atom:entry', ns)
    parsed_items = []

    for idx, entry in enumerate(entries):
        title_date = entry.find('atom:title', ns).text
        # Feed alternates link
        link_elem = entry.find('atom:link[@rel="alternate"]', ns)
        link = link_elem.attrib.get('href') if link_elem is not None else ""
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        # Parse content HTML to split into individual updates
        soup = BeautifulSoup(content_html, 'html.parser')
        
        current_type = "Update"
        current_content = []
        entry_item_count = 0
        
        # A generator function or simple logic to output items
        def add_item(type_name, elements):
            nonlocal entry_item_count
            html_str = "".join(str(e) for e in elements).strip()
            if html_str:
                # Get plain text without HTML for Tweeting
                clean_soup = BeautifulSoup(html_str, 'html.parser')
                
                # Unpack links to keep their href next to text, or just normal clean-up
                # For tweets, we want clean, short readable text.
                text_str = clean_soup.get_text(separator=' ').strip()
                # Replace multiple whitespace/newlines with a single space
                text_str = re.sub(r'\s+', ' ', text_str)
                
                # Generate unique ID for front-end selection
                unique_id = f"{title_date.replace(' ', '_').replace(',', '')}_{idx}_{entry_item_count}"
                entry_item_count += 1
                
                parsed_items.append({
                    'id': unique_id,
                    'date': title_date,
                    'type': type_name,
                    'html': html_str,
                    'text': text_str,
                    'link': link
                })

        for element in soup.children:
            if element.name == 'h3':
                # Save previous update block before starting a new one
                if current_content:
                    add_item(current_type, current_content)
                current_type = element.get_text().strip()
                current_content = []
            elif element.name is not None or (isinstance(element, str) and element.strip()):
                current_content.append(element)
                
        # Save last update block
        if current_content:
            add_item(current_type, current_content)

    return parsed_items

@app.route('/')
def index():
    """Serve the main application web page."""
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    """API endpoint to get the list of BigQuery releases. Supports ?refresh=true."""
    global cache
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is valid and refresh not requested
    if not force_refresh and cache['data'] is not None and (current_time - cache['timestamp'] < CACHE_DURATION):
        return jsonify({
            'success': True,
            'source': 'cache',
            'last_updated': cache['timestamp'],
            'data': cache['data']
        })
        
    try:
        data = parse_release_notes()
        cache['data'] = data
        cache['timestamp'] = current_time
        return jsonify({
            'success': True,
            'source': 'network',
            'last_updated': current_time,
            'data': data
        })
    except Exception as e:
        # If network call fails, fallback to cache if available
        if cache['data'] is not None:
            return jsonify({
                'success': True,
                'source': 'cache_fallback',
                'error': str(e),
                'last_updated': cache['timestamp'],
                'data': cache['data']
            })
        return jsonify({
            'success': False,
            'error': f"Failed to fetch release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Run the server on port 5000 in debug mode
    app.run(debug=True, port=5000)
