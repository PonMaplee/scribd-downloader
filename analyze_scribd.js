// Script to analyze Scribd HTML structure
const fs = require('fs');
const html = fs.readFileSync('scribd_raw.html', 'utf8');

// 1. Find JSONP page URLs
console.log('=== JSONP PAGE URLS ===');
const jsonpPattern = /https?:\/\/[^"'\s]*\.jsonp/g;
const jsonpMatches = [...html.matchAll(jsonpPattern)];
console.log('Total JSONP URLs found:', jsonpMatches.length);
jsonpMatches.slice(0, 5).forEach(m => console.log(m[0]));

// 2. Find addPage calls
console.log('\n=== addPage CALLS ===');
const addPagePattern = /addPage\(\{([^}]+)\}\)/g;
const addPageMatches = [...html.matchAll(addPagePattern)];
console.log('Total addPage calls:', addPageMatches.length);
addPageMatches.slice(0, 3).forEach(m => console.log(m[0].substring(0, 200)));

// 3. Find contentUrl pattern  
console.log('\n=== contentUrl CONTEXT ===');
const contentIdx = html.indexOf('contentUrl');
if (contentIdx > -1) {
  // Find the surrounding code
  const chunk = html.substring(contentIdx - 100, contentIdx + 300);
  console.log(chunk.replace(/\n/g, ' '));
}

// 4. Find scribdassets image URLs
console.log('\n=== SCRIBDASSETS IMAGE URLS ===');
const scribdImgPattern = /https?:\/\/[^"'\s]*scribdassets\.com[^"'\s]*/g;
const scribdImgs = [...html.matchAll(scribdImgPattern)];
const uniqueImgs = [...new Set(scribdImgs.map(m => m[0]))];
console.log('Total unique scribdassets URLs:', uniqueImgs.length);
uniqueImgs.slice(0, 10).forEach(u => console.log(u));

// 5. Find document metadata
console.log('\n=== DOCUMENT META ===');
const titleMatch = html.match(/<title>([^<]+)<\/title>/);
console.log('Title:', titleMatch ? titleMatch[1] : 'NOT FOUND');

const pageCountMatch = html.match(/page_count['":\s]+(\d+)/);
console.log('Page count:', pageCountMatch ? pageCountMatch[1] : 'NOT FOUND');

// 6. Look for ReactReader or Document reader config
console.log('\n=== READER CONFIG ===');
const readerIdx = html.indexOf('ReactReader');
if (readerIdx > -1) {
  console.log('ReactReader found at:', readerIdx);
  console.log(html.substring(readerIdx, readerIdx + 200));
} else {
  console.log('ReactReader: NOT FOUND');
}

// 7. Search for specific page content URL pattern
console.log('\n=== PAGE CONTENT URLS (html2-f or similar) ===');
const pageContentPattern = /https?:\/\/html[^"'\s]*\/pages\/[^"'\s]*/g;
const pageContentMatches = [...html.matchAll(pageContentPattern)];
console.log('Total page content URLs:', pageContentMatches.length);
pageContentMatches.slice(0, 5).forEach(m => console.log(m[0]));

// 8. Look for docManager pattern
console.log('\n=== docManager CONTEXT ===');
const docMgrIdx = html.indexOf('docManager');
if (docMgrIdx > -1) {
  console.log(html.substring(docMgrIdx - 50, docMgrIdx + 500).replace(/\n/g, ' '));
}
