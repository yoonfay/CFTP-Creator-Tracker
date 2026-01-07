// Quick script to check if .env file has all required values
require('dotenv').config();

console.log('====================================');
console.log('  CHECKING .ENV FILE CONFIGURATION');
console.log('====================================\n');

// Check Prometric API credentials
console.log('📋 Prometric API Credentials:');
console.log('   PROMETRIC_CLIENT_ID:', process.env.PROMETRIC_CLIENT_ID ? '✅ Set' : '❌ Missing');
console.log('   PROMETRIC_CLIENT_SECRET:', process.env.PROMETRIC_CLIENT_SECRET ? '✅ Set' : '❌ Missing');
console.log('   PROMETRIC_RESOURCE:', process.env.PROMETRIC_RESOURCE ? '✅ Set' : '❌ Missing');
console.log('   PROMETRIC_USERNAME:', process.env.PROMETRIC_USERNAME ? '✅ Set' : '❌ Missing');
console.log('   PROMETRIC_PASSWORD:', process.env.PROMETRIC_PASSWORD ? '✅ Set' : '❌ Missing');

console.log('\n🌐 GEE Portal Credentials (for Playwright):');
console.log('   GEE_USERNAME:', process.env.GEE_USERNAME || '❌ Missing');
console.log('   GEE_PASSWORD:', process.env.GEE_PASSWORD ? `✅ Set (${process.env.GEE_PASSWORD})` : '❌ Missing');
console.log('   GEE_LOGIN_URL:', process.env.GEE_LOGIN_URL || '❌ Missing');
console.log('   GEE_FIND_ELIGIBILITY_URL:', process.env.GEE_FIND_ELIGIBILITY_URL || '❌ Missing');

console.log('\n====================================');

// Check if GEE credentials are missing
if (!process.env.GEE_USERNAME || !process.env.GEE_PASSWORD) {
    console.log('\n❌ ERROR: GEE Portal credentials are missing!\n');
    console.log('Add these lines to your .env file:\n');
    console.log('GEE_USERNAME=Jerry.Tay');
    console.log('GEE_PASSWORD=4bRi8G%5nzX5');
    console.log('GEE_LOGIN_URL=https://gee.prometric.com/login.aspx');
    console.log('GEE_FIND_ELIGIBILITY_URL=https://gee.prometric.com/FindElig.aspx');
    console.log('\n====================================\n');
} else {
    console.log('\n✅ All GEE credentials are set!\n');
    console.log('====================================\n');
}

