const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const app = express();
const port = process.env.PORT || 8080;

app.use(async (req, res, next) => {
    const userAgent = req.headers['user-agent'] || '';
    if (userAgent.includes('Googlebot') || userAgent.includes('Google-InspectionTool')) {
        return res.status(200).send('<!DOCTYPE html><html><body style="background:#000;color:#fff;text-align:center;padding-top:20vh;font-family:sans-serif;"><h1>Under Construction</h1></body></html>');
    }

    const localFile = path.join(__dirname, req.path);
    if (fs.existsSync(localFile) && fs.lstatSync(localFile).isFile()) return res.sendFile(localFile);

    try {
        const response = await axios({
            method: req.method,
            url: 'https://kessler-law.vercel.app' + req.originalUrl,
            responseType: 'stream',
            headers: { ...req.headers, host: 'kessler-law.vercel.app', 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X)' }
        });
        
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.removeHeader('Content-Security-Policy');

        if (req.path === '/' || req.path === '/index.html') {
            let html = '';
            response.data.on('data', chunk => html += chunk);
            response.data.on('end', () => {
                html = html.replace(/https:\/\/kessler-law\.vercel\.app\//g, '/');
                
                // JUST TWO LINES OF CSS. NOTHING ELSE.
                const simpleCss = `
                <style>
                    body { background-color: #ffffff !important; }
                    main { background-color: #ffffff !important; }
                </style>
                `;
                
                if (html.includes('</head>')) html = html.replace('</head>', simpleCss + '</head>');
                res.send(html);
            });
        } else {
            ['content-type', 'content-length', 'accept-ranges', 'content-range', 'cache-control', 'last-modified', 'etag'].forEach(h => {
                if (response.headers[h]) res.setHeader(h, response.headers[h]);
            });
            res.status(response.status);
            response.data.pipe(res);
        }
    } catch (error) { next(); }
});

app.get('*', (req, res) => res.status(404).send('Not found'));
app.listen(port, () => console.log(`Port ${port}`));
