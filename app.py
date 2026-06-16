import os
import re
import json
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

CACHE_FILE = 'cache.json'
CACHE_EXPIRY_SECONDS = 3600  # 1 hour
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
NS = {'atom': 'http://www.w3.org/2005/Atom'}

def fetch_and_parse_feed():
    try:
        # Use urllib or requests. Let's use urllib to be absolutely certain it runs 
        # even if requests package takes time to install, but requests is already in virtualenv.
        # Let's use urllib since it is built-in.
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        entries = []
        
        # Parse XML entries
        for entry_el in root.findall('atom:entry', NS):
            date_str = entry_el.find('atom:title', NS).text
            updated_str = entry_el.find('atom:updated', NS).text
            
            link_el = entry_el.find('atom:link[@rel="alternate"]', NS)
            url_str = link_el.attrib['href'] if link_el is not None else ""
            if not url_str and link_el is None:
                # Fallback link search
                for link in entry_el.findall('atom:link', NS):
                    if link.attrib.get('rel') == 'alternate':
                        url_str = link.attrib.get('href')
                        break
            
            content_el = entry_el.find('atom:content', NS)
            if content_el is None:
                continue
                
            html_content = content_el.text
            if not html_content:
                continue
                
            soup = BeautifulSoup(html_content, 'html.parser')
            
            current_type = "Update"
            current_paras = []
            
            def save_sub_entry(note_type, elements):
                if not elements:
                    return
                
                # Render elements as HTML string
                desc_html = "".join(str(el) for el in elements)
                # Text content for tweeting and search
                desc_text = "".join(el.get_text() for el in elements).strip()
                desc_text = re.sub(r'\s+', ' ', desc_text)
                
                # Assign a unique ID based on date, type and content hash
                item_id = f"{date_str.replace(' ', '_')}_{note_type.lower()}_{hash(desc_text) & 0xffffffff}"
                
                entries.append({
                    'id': item_id,
                    'date': date_str,
                    'updated': updated_str,
                    'url': url_str,
                    'type': note_type,
                    'content_html': desc_html,
                    'content_text': desc_text
                })

            for child in soup.children:
                if child.name == 'h3':
                    save_sub_entry(current_type, current_paras)
                    current_type = child.get_text().strip()
                    current_paras = []
                elif child.name is not None:
                    current_paras.append(child)
            
            save_sub_entry(current_type, current_paras)
            
        return entries
    except Exception as e:
        print(f"Error parsing feed: {e}")
        raise e

def get_release_notes(force_refresh=False):
    now = time.time()
    
    # Check if cache exists and is valid
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r') as f:
                cache_data = json.load(f)
            if now - cache_data.get('timestamp', 0) < CACHE_EXPIRY_SECONDS:
                print("Serving from cache...")
                return cache_data.get('entries', []), False
        except Exception as e:
            print(f"Failed to read cache: {e}")
            
    # Fetch fresh data
    print("Fetching fresh feed...")
    entries = fetch_and_parse_feed()
    
    # Save cache
    try:
        with open(CACHE_FILE, 'w') as f:
            json.dump({
                'timestamp': now,
                'entries': entries
            }, f)
    except Exception as e:
        print(f"Failed to write cache: {e}")
        
    return entries, True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def api_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        entries, is_fresh = get_release_notes(force_refresh)
        return jsonify({
            'success': True,
            'fetched_fresh': is_fresh,
            'count': len(entries),
            'entries': entries
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8080, debug=True)
