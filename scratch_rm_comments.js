const fs = require('fs');

const file = 'c:\\\\xampp\\\\htdocs\\\\integrated-spice-system\\\\frontend\\\\src\\\\layouts\\\\DashboardLayout.js';
let content = fs.readFileSync(file, 'utf8');

const regex = /("(?:\\[\s\S]|[^"])*"|'(?:\\[\s\S]|[^'])*'|`(?:\\[\s\S]|[^`])*`)|(\/\*[\s\S]*?\*\/|\/\/.*)/g;

content = content.replace(regex, (match, group1, group2) => {
    if (group2) {
        return "";
    } else {
        return group1;
    }
});

// Remove empty lines that just had a comment
content = content.split('\n').filter(line => line.trim() !== '').join('\n');

fs.writeFileSync(file, content);
console.log('Comments removed successfully.');
