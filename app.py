from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import requests
import os
from dotenv import load_dotenv
import re

load_dotenv()

app = Flask(__name__)
CORS(app)

OSINTHIVE_API_TOKEN = os.getenv('OSINTHIVE_API_TOKEN', "YOUR-API-KEY")
OSINTHIVE_API_URL = "https://leakosintapi.com/"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/analyze', methods=['POST'])
def analyze_input():
    try:
        data = request.get_json()
        user_input = data.get('input', '').strip()
        
        if not user_input:
            return jsonify({'error': 'Empty input'}), 400
        
        payload = {
            "token": OSINTHIVE_API_TOKEN,
            "request": user_input,
            "limit": 100,
            "lang": "en",
            "type": "json"
        }
        
        response = requests.post(OSINTHIVE_API_URL, json=payload, timeout=30)
        
        try:
            api_data = response.json()
            return jsonify({
                'success': True,
                'input': user_input,
                'api_response': api_data,
                'status_code': response.status_code
            })
        except:
            return jsonify({
                'success': response.status_code == 200,
                'input': user_input,
                'api_response': response.text,
                'status_code': response.status_code
            })
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e),
            'input': user_input
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)