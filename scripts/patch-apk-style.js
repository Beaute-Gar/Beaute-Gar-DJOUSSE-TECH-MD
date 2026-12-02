const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// On utilise python ou le module powershell sans interpolation
console.log('Patching APK directly...');
