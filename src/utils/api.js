// Centralized fetch with auto auth, refresh-once, and credentials



import { getValidToken, clearAuth } from "./auth";



import { getAPIBaseURL } from "./config";







// Preserve a reference to the original fetch so our interceptor doesn't recurse.



// Will be set (or confirmed) when installApiFetchInterceptor runs in the browser.



let originalFetch = null;



if (typeof window !== "undefined" && typeof window.fetch === "function") {



  originalFetch = window.fetch.bind(window);



} else if (typeof fetch === "function") {



  originalFetch = fetch; // non-browser (tests / SSR)



}







let inFlightRefresh = null;







function toAbsoluteUrl(url) {



  if (typeof url !== "string") return url;



  // Absolute URLs stay as-is



  if (/^https?:\/\//i.test(url)) return url;



  // Get API base URL dynamically using centralized config



  const API_BASE = getAPIBaseURL();



  // Ensure exactly one slash between base and path



  const base = API_BASE.replace(/\/$/, "");



  const path = url.startsWith("/") ? url : `/${url}`;



  return `${base}${path}`;



}







async function refreshAccessToken() {



  if (!inFlightRefresh) {



    const f =



      (typeof window !== "undefined" && window.__originalFetch) ||



      originalFetch;



    const oldToken = localStorage.getItem("token");



    inFlightRefresh = f(toAbsoluteUrl("/auth/refresh"), {



      method: "POST",



      headers: { "Content-Type": "application/json" },



      body: JSON.stringify({ token: oldToken }),



    })



      .then(async (res) => {



        if (!res.ok) throw new Error("refresh_failed");



        const data = await res.json();



        if (data?.token) {



          localStorage.setItem("token", data.token);



          return data.token;



        }



        throw new Error("no_token");



      })



      .catch((e) => {



        clearAuth();



        throw e;



      })



      .finally(() => {



        inFlightRefresh = null;



      });



  }



  return inFlightRefresh;



}







export async function apiFetch(



  input,



  init = {},



  options = { retryOn401: true }



) {



  const rawUrl = typeof input === "string" ? input : input.url;



  const url = toAbsoluteUrl(rawUrl);



  let token = getValidToken();



  const headers = new Headers(init.headers || {});



  if (token) headers.set("Authorization", `Bearer ${token}`);



  // Avoid forcing Content-Type for FormData



  const isFormData =



    init &&



    init.body &&



    typeof FormData !== "undefined" &&



    init.body instanceof FormData;



  if (!isFormData) {



    headers.set(



      "Content-Type",



      headers.get("Content-Type") || "application/json"



    );



  }







  // Do not force credentials for all requests; only use what caller passes



  // Always use the preserved original fetch to avoid recursive interception.



  const fetchImpl =



    (typeof window !== "undefined" && window.__originalFetch) ||



    originalFetch ||



    fetch;



  const doFetch = async () => {

    const controller = new AbortController();

    const timeoutId = setTimeout(() => controller.abort(), 30000);



    try {

      return await fetchImpl(url, {

        ...init,

        headers,

        signal: init.signal || controller.signal,

      });

    } catch (e) {

      if (e?.name === "AbortError") {

        throw new Error(`Request timed out after 30000ms: ${url}`);

      }

      throw e;

    } finally {

      clearTimeout(timeoutId);

    }

  };







  let response = await doFetch();



  if (response.status === 401 && options.retryOn401) {



    try {



      // If token missing/expired, try refresh



      await refreshAccessToken();



      token = getValidToken();



      const retryHeaders = new Headers(init.headers || {});



      if (token) retryHeaders.set("Authorization", `Bearer ${token}`);



      if (!isFormData) {



        retryHeaders.set(



          "Content-Type",



          retryHeaders.get("Content-Type") || "application/json"



        );



      }



      response = await fetchImpl(url, {



        ...init,



        headers: retryHeaders,



      });



    } catch (e) {



      // refresh failed



      clearAuth();



      return response; // return original 401



    }



  }



  return response;



}







export function withJson(body) {



  return { body: JSON.stringify(body) };



}







// Optional: globally patch window.fetch so existing code benefits without refactor



export function installApiFetchInterceptor() {



  if (typeof window === "undefined" || window.__apiFetchInstalled) return;



  // Store original once; re-use if already captured.



  if (!window.__originalFetch) {



    window.__originalFetch = window.fetch.bind(window);



    originalFetch = window.__originalFetch;



  }



  window.fetch = (input, init) => apiFetch(input, init);



  window.__apiFetchInstalled = true;



}



