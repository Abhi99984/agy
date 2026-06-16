import os
import requests
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Memory cache for release notes
_cache = {
    "data": None,
    "last_fetched": None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_release_notes():
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # If fetch fails, return None to indicate we should use cache or return error
        return None

    try:
        soup = BeautifulSoup(response.content, 'xml')
        entries = []
        
        for entry in soup.find_all('entry'):
            date_str = entry.find('title').text if entry.find('title') else "Unknown Date"
            updated_str = entry.find('updated').text if entry.find('updated') else ""
            link_el = entry.find('link', rel='alternate') or entry.find('link')
            link_href = link_el['href'] if link_el and link_el.has_attr('href') else ""
            
            content_el = entry.find('content')
            content_html = content_el.text if content_el else ""
            
            content_soup = BeautifulSoup(content_html, 'html.parser')
            updates_in_entry = []
            
            h3s = content_soup.find_all('h3')
            if not h3s:
                updates_in_entry.append({
                    "type": "General",
                    "html": content_html,
                    "text": content_soup.get_text().strip()
                })
            else:
                for i, h3 in enumerate(h3s):
                    category = h3.get_text().strip()
                    if 'deprecat' in category.lower():
                        continue
                    sibling_html = []
                    sibling_text = []
                    next_node = h3.next_sibling
                    while next_node and next_node.name != 'h3':
                        if next_node.name:
                            sibling_html.append(str(next_node))
                            sibling_text.append(next_node.get_text())
                        elif isinstance(next_node, str) and next_node.strip():
                            sibling_html.append(next_node)
                            sibling_text.append(next_node.strip())
                        next_node = next_node.next_sibling
                    
                    html_content = "".join(sibling_html).strip()
                    text_content = " ".join(sibling_text).strip()
                    
                    updates_in_entry.append({
                        "type": category,
                        "html": html_content,
                        "text": text_content
                    })
            
            entries.append({
                "date": date_str,
                "updated": updated_str,
                "link": link_href,
                "updates": updates_in_entry
            })
            
        return entries
    except Exception as e:
        print(f"Error parsing feed: {e}")
        return None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or _cache["data"] is None:
        fresh_data = parse_release_notes()
        if fresh_data is not None:
            _cache["data"] = fresh_data
            from datetime import datetime
            _cache["last_fetched"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        elif _cache["data"] is None:
            return jsonify({"error": "Failed to fetch release notes from source"}), 500
            
    return jsonify({
        "data": _cache["data"],
        "last_fetched": _cache["last_fetched"]
    })

if __name__ == '__main__':
    # Run the server on port 5000
    app.run(debug=True, port=5000)
