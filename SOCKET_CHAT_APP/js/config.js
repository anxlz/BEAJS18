// App Settings
// Served By Backend
const servedByBackend = location.pathname.startsWith("/app/");

window.APP_CONFIG = {
    API_URL: servedByBackend ? location.origin : "http://localhost:3000"
};
