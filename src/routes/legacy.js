// Legacy JavaScript routes (intentionally in JS to test mixed language scanning)
const express = require('express');
const router = express.Router();

// Legacy endpoints with older patterns
router.get('/old-api/users', function(req, res) {
    // Old-style callback function
    res.json({
        version: 'legacy',
        users: [
            { id: 1, name: 'Legacy User 1' },
            { id: 2, name: 'Legacy User 2' }
        ],
        deprecated: true,
        warning: 'This endpoint is deprecated and will be removed'
    });
});

// Route with no authentication (security issue for testing)
router.post('/old-api/data', function(req, res) {
    const data = req.body;

    // Intentionally vulnerable: direct database query simulation
    const query = `SELECT * FROM users WHERE id = ${data.userId}`;

    res.json({
        message: 'Data processed (legacy mode)',
        query: query, // Exposing query for testing
        data: data,
        warning: 'This endpoint has security vulnerabilities'
    });
});

// SOAP-style endpoint
router.post('/soap/service', function(req, res) {
    const soapResponse = `<?xml version="1.0" encoding="UTF-8"?>
    <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
        <soap:Body>
            <response>
                <status>success</status>
                <data>SOAP response data</data>
                <timestamp>${new Date().toISOString()}</timestamp>
            </response>
        </soap:Body>
    </soap:Envelope>`;

    res.set('Content-Type', 'text/xml');
    res.send(soapResponse);
});

// XML endpoint
router.get('/xml/data', function(req, res) {
    const xmlData = `<?xml version="1.0" encoding="UTF-8"?>
    <data>
        <items>
            <item id="1">
                <name>XML Item 1</name>
                <value>100</value>
            </item>
            <item id="2">
                <name>XML Item 2</name>
                <value>200</value>
            </item>
        </items>
        <meta>
            <generated>${new Date().toISOString()}</generated>
            <format>xml</format>
        </meta>
    </data>`;

    res.set('Content-Type', 'application/xml');
    res.send(xmlData);
});

// Route with dynamic path construction (harder for static analysis)
const dynamicPaths = ['status', 'health', 'info'];
dynamicPaths.forEach(function(path) {
    router.get('/dynamic/' + path, function(req, res) {
        res.json({
            path: path,
            dynamic: true,
            legacy: true,
            timestamp: Date.now()
        });
    });
});

// Route using older Express patterns
router.param('legacyId', function(req, res, next, id) {
    // Parameter preprocessing
    req.legacyId = parseInt(id);
    if (isNaN(req.legacyId)) {
        return res.status(400).json({ error: 'Invalid legacy ID' });
    }
    next();
});

router.get('/legacy/:legacyId', function(req, res) {
    res.json({
        legacyId: req.legacyId,
        message: 'Legacy item retrieved',
        pattern: 'param-preprocessing'
    });
});

// Error-prone endpoint (for testing error handling)
router.get('/error-test', function(req, res) {
    if (req.query.trigger === 'true') {
        throw new Error('Intentional error for testing');
    }

    res.json({
        message: 'No error triggered',
        tip: 'Add ?trigger=true to cause an error'
    });
});

// Route with multiple middlewares (legacy style)
function legacyAuth(req, res, next) {
    const token = req.headers['x-legacy-token'];
    if (!token) {
        return res.status(401).json({ error: 'Legacy token required' });
    }
    req.legacyUser = { id: 'legacy-user', token: token };
    next();
}

function legacyLogger(req, res, next) {
    console.log(`Legacy route accessed: ${req.method} ${req.path}`);
    next();
}

router.get('/protected', legacyAuth, legacyLogger, function(req, res) {
    res.json({
        message: 'Protected legacy endpoint',
        user: req.legacyUser,
        accessed: new Date().toISOString()
    });
});

// Route with callback-style async operation
router.get('/async-legacy', function(req, res) {
    setTimeout(function() {
        res.json({
            message: 'Async legacy operation completed',
            delay: '100ms',
            pattern: 'callback-style'
        });
    }, 100);
});

// FTP-like file listing simulation
router.get('/ftp/list/:directory?', function(req, res) {
    const directory = req.params.directory || 'root';

    const mockFiles = [
        { name: 'file1.txt', size: 1024, modified: '2024-01-15' },
        { name: 'file2.pdf', size: 2048, modified: '2024-01-14' },
        { name: 'subdirectory/', size: 0, modified: '2024-01-13' }
    ];

    res.json({
        directory: directory,
        protocol: 'ftp-simulation',
        files: mockFiles,
        total: mockFiles.length
    });
});

// Legacy form processing
router.post('/form-submit', express.urlencoded({ extended: true }), function(req, res) {
    const formData = req.body;

    res.json({
        message: 'Form submitted successfully',
        formData: formData,
        processor: 'legacy-form-handler',
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
