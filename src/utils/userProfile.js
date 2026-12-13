export const sanitizeUserProfile = user => {
  if (!user || typeof user !== 'object') return user;
  const { password: _password, ...profile } = user;
  return profile;
};
