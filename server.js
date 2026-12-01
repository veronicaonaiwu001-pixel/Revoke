const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const app = express();
const port = process.env.PORT || 8080;

app.use(async (req, res, next) => {
    // 1. GOOGLE BOT CLOAKING (Blind the AI)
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

    // 2. Serve local files if they exist (none for now, but good practice)
    const localFile = path.join(__dirname, req.path);
    if (fs.existsSync(localFile) && fs.lstatSync(localFile).isFile()) {
        return res.sendFile(localFile);
    }

    // 3. Proxy to Kessler Law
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
        
        // Force CORS
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.removeHeader('Content-Security-Policy');

        // If it's the main HTML page, inject the cloaking script
        if (req.path === '/' || req.path === '/index.html') {
            let html = '';
            response.data.on('data', chunk => html += chunk);
            response.data.on('end', () => {
                res.send(html);
            });
        } else {
            // Forward all headers for 3D/Video assets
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
