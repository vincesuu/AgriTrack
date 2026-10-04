module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: '.env',
        allowlist: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
        safe: false,
        allowUndefined: false,
      },
    ],
  ],
};
