// Fetch and analyze a JSONP page file to understand its structure
const axios = require('axios');

async function main() {
  try {
    // Fetch page 1 JSONP
    const url = 'https://html.scribdassets.com/8gx92ydo74brv36u/pages/1-8a69f9a709.jsonp';
    const res = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.scribd.com/'
      },
      timeout: 5000
    });

    const data = res.data;
    console.log('Type:', typeof data);
    console.log('Length:', data.length);
    console.log('\n=== FIRST 2000 CHARS ===');
    console.log(data.substring(0, 2000));
    console.log('\n=== LAST 500 CHARS ===');
    console.log(data.substring(data.length - 500));

    // Check for image references
    const imgPattern = /https?:\/\/[^"'\s)]+\.(jpg|png|webp|gif)/gi;
    const imgs = [...data.matchAll(imgPattern)];
    console.log('\n=== IMAGE URLS IN JSONP ===');
    console.log('Count:', imgs.length);
    imgs.slice(0, 5).forEach(m => console.log(m[0]));

    // Check for SVG or text content
    console.log('\n=== Contains SVG:', data.includes('<svg'));
    console.log('=== Contains text_layer:', data.includes('text_layer'));
    console.log('=== Contains <div:', data.includes('<div'));
    console.log('=== Contains <span:', data.includes('<span'));
    console.log('=== Contains <img:', data.includes('<img'));
    console.log('=== Contains absUrl:', data.includes('absUrl'));

  } catch(e) {
    console.error('Error:', e.message);
  }
}
main();
