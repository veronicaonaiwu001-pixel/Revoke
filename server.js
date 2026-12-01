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
                
                // 1. REWRITE ABSOLUTE ASSETS
                html = html.replace(/https:\/\/kessler-law\.vercel\.app\//g, '/');
                
                // 2. THE BRUTAL WHITE OVERRIDE
                const forcedStyles = `
                <style>
                    /* Target EVERYTHING that could be white or off-white */
                    body, main, section, div, article, 
                    .bg-white, .bg-gray-50, .bg-gray-100, .bg-slate-50,
                    [style*="background-color: rgb(255, 255, 255)"], 
                    [style*="background: rgb(255, 255, 255)"],
                    [style*="background-color: #fff"],
                    [style*="background: #fff"] {
                        background-color: #ffffff !important;
                    }

                    /* Target the dark sections to keep them dark */
                    .bg-black, .bg-gray-900, .bg-slate-900,
                    [style*="background-color: rgb(0, 0, 0)"], 
                    [style*="background: rgb(0, 0, 0)"] {
                        background-color: #0f172a !important;
                    }
                </style>
                `;
                
                // Remove any old injected scripts just in case
                html = html.replace(/<script>\s*document.addEventListener\('DOMContentLoaded'[\s\S]*?<\/script>/g, '');
                
                if (html.includes('</head>')) {
                    html = html.replace('</head>', forcedStyles + '</head>');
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
