export const environment = {
  production: false,
  api: {
    baseUrl: '/rvd',
    securityAuthUrl: '/security-auth',
  },
  auth: {
    applicationId: 55200,
    tokenStorageKey: 'rvd.auth.token',
    userStorageKey: 'rvd.auth.user',
    loginRedirectUrl: '/rvd',
    logoutRedirectUrl: '',
    sessionRequiredUrl: '/sesion-requerida',
  },
  sidebarTheme: {
    color: '#001C7C',
  },
  careerProfessor: {
    maxActivityHours: 40,
  },
  recaptcha: {},
};
