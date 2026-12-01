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
                
                // 2. REWRITE ABSOLUTE ASSETS TO RELATIVE SO THEY GO THROUGH OUR PROXY
                // This fixes the broken images and CSS
                html = html.replace(/https:\/\/kessler-law\.vercel\.app\//g, '/');
                
                // 3. THE AGGRESSIVE COLOR HIJACK SCRIPT
                const colorHijack = `
                <script>
                document.addEventListener('DOMContentLoaded', function() {
                    // Function to aggressively repaint elements
                    function repaint() {
                        const allElements = document.querySelectorAll('*');
                        allElements.forEach(el => {
                            const style = window.getComputedStyle(el);
                            const bg = style.backgroundColor;
                            
                            // If the background is pure white or a very light gray
                            if (bg === 'rgb(255, 255, 255)' || bg === 'rgb(250, 250, 250)' || bg === 'rgb(248, 249, 250)') {
                                el.style.setProperty('background-color', '#f4efe6', 'important'); // Elegant warm cream
                            }
                            
                            // If the background is black or dark gray, keep it deep navy
                            if (bg === 'rgb(0, 0, 0)' || bg === 'rgb(10, 10, 10)' || bg === 'rgb(17, 24, 39)') {
                                el.style.setProperty('background-color', '#0f172a', 'important');
                            }
                        });
                    }

                    // Run immediately and then watch for React rendering new elements
                    repaint();
                    const observer = new MutationObserver(repaint);
                    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
                });
                </script>
                `;
                
                if (html.includes('</body>')) {
                    html = html.replace('</body>', colorHijack + '</body>');
                }
                
                res.send(html);
            });
        } else {
            // Forward headers for 3D/Video assets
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
