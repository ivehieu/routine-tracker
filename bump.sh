#!/bin/sh
# Đổi số phiên bản của style.css / app.js trong index.html để trình duyệt tải file mới. Chạy trước mỗi lần push.
cd "$(dirname "$0")"
V=$(date +%Y%m%d%H%M)
sed -i '' -E "s#href=\"style\.css(\?v=[0-9]+)?\"#href=\"style.css?v=$V\"#; s#src=\"app\.js(\?v=[0-9]+)?\"#src=\"app.js?v=$V\"#" index.html
grep -o 'style.css?v=[0-9]*\|app.js?v=[0-9]*' index.html
