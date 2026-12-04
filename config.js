(function (global) {
    // Direct Vercel backend URL
    var BACKEND_BASE_URL = "https://bortfolio-backend.vercel.app";

    global.PORTFOLIO_CONFIG = {
        BACKEND_BASE_URL: BACKEND_BASE_URL,
        API_BASE_URL: BACKEND_BASE_URL + "/api"
    };
})(window);
