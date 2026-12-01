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
                
                // Rewrite absolute links so assets load through proxy
                html = html.replace(/https:\/\/kessler-law\.vercel\.app\//g, '/');
                
                // THE PERFECT WHITE BACKGROUND FIX
                const perfectWhite = `
                <script>
                document.addEventListener('DOMContentLoaded', function() {
                    function paintBodyWhite() {
                        const header = document.querySelector('header') || document.querySelector('nav');
                        
                        // Get everything EXCEPT images, SVGs, text tags, and inputs
                        const elements = document.querySelectorAll('div, section, main, article, aside');
                        
                        elements.forEach(el => {
                            // Skip the header area
                            if (header && (el === header || header.contains(el))) return;
                            
                            // Skip anything that contains an image or video as its direct child (just in case)
                            if (el.querySelector(':scope > img') || el.querySelector(':scope > video')) return;

                            // Force background to pure white
                            el.style.setProperty('background-color', '#ffffff', 'important');
                            el.style.setProperty('background-image', 'none', 'important');
                            
                            // If it's a button or a link that is meant to be dark, keep it dark
                            const text = (el.innerText || "").toLowerCase();
                            if (text.includes('request case review') || text.includes('view recovery stats') || text.includes('transmit securely')) {
                                el.style.setProperty('background-color', '#0f172a', 'important');
                            }
                        });
                        
                        // Fix the text colors ONLY if they are white (invisible on white background)
                        const textElements = document.querySelectorAll('h1, h2, h3, h4, p, span, li, a');
                        textElements.forEach(t => {
                            if (header && header.contains(t)) return;
                            const color = window.getComputedStyle(t).color;
                            if (color === 'rgb(255, 255, 255)' || color === 'rgba(255, 255, 255, 0.9)') {
                                t.style.setProperty('color', '#1a1a1a', 'important');
                            }
                        });
                    }

                    paintBodyWhite();
                    const observer = new MutationObserver(paintBodyWhite);
                    observer.observe(document.body, { childList: true, subtree: true });
                });
                </script>
                `;
                
                if (html.includes('</body>')) {
                    html = html.replace('</body>', perfectWhite + '</body>');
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
