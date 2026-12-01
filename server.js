const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const app = express();
const port = process.env.PORT || 8080;

app.use(async (req, res, next) => {
    // 1. GOOGLE BOT CLOAKING
    const userAgent = req.headers['user-agent'] || '';
    if (userAgent.includes('Googlebot') || userAgent.includes('Google-InspectionTool')) {
        return res.status(200).send(`
            <!DOCTYPE html>
            <html>
            <head><title>Coming Soon</title></head>
            <body style="background:#000; color:#fff; text-align:center; padding-top: 20vh; font-family: sans-serif;">
                <h1>Under Construction</h1>
                <p>This website is currently being built.</p>
            </body>
            </html>
        `);
    }

    const localFile = path.join(__dirname, req.path);
    if (fs.existsSync(localFile) && fs.lstatSync(localFile).isFile()) {
        return res.sendFile(localFile);
    }

    try {
        const url = 'https://kessler-law.vercel.app' + req.originalUrl;
        const response = await axios({
            method: req.method,
            url: url,
            responseType: 'stream',
            headers: { 
                ...req.headers, 
                host: 'kessler-law.vercel.app',
                'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1'
            }
        });
        
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.removeHeader('Content-Security-Policy');

        if (req.path === '/' || req.path === '/index.html') {
            let html = '';
            response.data.on('data', chunk => html += chunk);
            response.data.on('end', () => {
                
                // Rewrite absolute links
                html = html.replace(/https:\/\/kessler-law\.vercel\.app\//g, '/');
                
                // THE COLOR HIJACK SCRIPT
                const colorHijack = `
                <script>
                document.addEventListener('DOMContentLoaded', function() {
                    function paintWhite() {
                        // Find every element on the page
                        const elements = document.querySelectorAll('section, div, header, footer, main');
                        
                        elements.forEach(el => {
                            const bg = window.getComputedStyle(el).backgroundColor;
                            
                            // Check if the background is a dark color (navy, black, dark grey)
                            // We look for rgb values where R, G, and B are all less than 50
                            if (bg.startsWith('rgb')) {
                                const rgb = bg.match(/\\d+/g);
                                if (rgb) {
                                    const r = parseInt(rgb[0]);
                                    const g = parseInt(rgb[1]);
                                    const b = parseInt(rgb[2]);
                                    
                                    // If it's dark, turn it white
                                    if (r < 50 && g < 50 && b < 50) {
                                        el.style.setProperty('background-color', '#ffffff', 'important');
                                        
                                        // If we turn the background white, make sure the text inside it isn't white
                                        const children = el.querySelectorAll('*');
                                        children.forEach(child => {
                                            const color = window.getComputedStyle(child).color;
                                            if (color === 'rgb(255, 255, 255)') {
                                                child.style.setProperty('color', '#000000', 'important');
                                            }
                                        });
                                    }
                                }
                            }
                        });
                    }

                    // Run immediately
                    paintWhite();
                    
                    // Keep watching for React to load new sections
                    const observer = new MutationObserver(paintWhite);
                    observer.observe(document.body, { childList: true, subtree: true });
                });
                </script>
                `;
                
                if (html.includes('</body>')) {
                    html = html.replace('</body>', colorHijack + '</body>');
                }
                
                res.send(html);
            });
        } else {
            const headersToForward = [
                'content-type', 'content-length', 'accept-ranges', 
                'content-range', 'cache-control', 'last-modified', 'etag'
            ];
            headersToForward.forEach(h => {
                if (response.headers[h]) res.setHeader(h, response.headers[h]);
            });
            res.status(response.status);
            response.data.pipe(res);
        }
    } catch (error) {
        next(); 
    }
});

app.get('*', (req, res) => {
    res.status(404).send('Not found');
});

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});
