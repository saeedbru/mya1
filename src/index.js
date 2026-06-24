import React, { useEffect, useState } from "react";

import "./styles/index.css";

import ReactDOM from "react-dom/client";

import "./i18n";

import { BrowserRouter, Routes, Route } from "react-router-dom";

import Projects from "./pages/projects/Projects";

import MainMenu from "./components/menu/MainMenu.js";

import ProjectDetails from "./pages/projects/projectDetails";

import Login from "./pages/login/Login";

import ForgotPassword from "./pages/login/ForgotPassword";

import SignUp from "./pages/login/SignUp";

import Activitys from "./pages/activities/Activitys.js";

import AddProject from "./pages/projects/AddProject.js";

import App from "./pages/app/App.js";

import ActivityDetails from "./pages/activities/activityDetails";

import ActivityDetailsClean from "./pages/activities/activityDetails-clean";

import AddActivity from "./pages/activities/AddActivity";

import AddResource from "./pages/resources/AddResource";

import Resources from "./pages/resources/resources.js";

import ResourceDetails from "./pages/resources/resourceDetails.js";

import UserInput from "./pages/users/userInput.js";

import UserDetails from "./pages/users/userDetails.js";

import UsersHome from "./pages/users/UsersHome.jsx";

import Settings from "./pages/settings/Settings";

import InboxPage from "./pages/inbox/InboxPage";

import NetworkPage from "./pages/network/NetworkPage";

import MessagesPage from "./pages/messages/MessagesPage";

import Posts from "./pages/posts/Posts";

import SearchPage from "./pages/search/SearchPage";

import HelpCenter from "./pages/help/HelpCenter";

import PrivacyPolicy from "./pages/privacy/PrivacyPolicy";

import TermsOfResource from "./pages/terms/TermsOfResource";

import CookiePolicy from "./pages/cookies/CookiePolicy";

// import MsB from "./pages/MsB/MsB";

import Documentation from "./pages/documentation/Documentation";

import APIReference from "./pages/api/APIReference";

import { installApiFetchInterceptor } from "./utils/api";

import { I18nProvider } from "./i18n/I18nContext";

import { getLocale } from "./i18n";

import { ThemeProvider, CssBaseline } from "@mui/material";

import theme from "./theme/muiTheme";

import Footer from "./components/layout/Footer";



// Install the API fetch interceptor once at startup (captures original fetch first)

installApiFetchInterceptor();

// GitHub

function Root() {

  const [, setBump] = useState(0);

  useEffect(() => {

    const onLocale = () => setBump((n) => n + 1);

    window.addEventListener("locale-changed", onLocale);

    return () => window.removeEventListener("locale-changed", onLocale);

  }, []);

  // Apply document direction (RTL/LTR) and lang attribute on locale changes

  useEffect(() => {

    const applyDir = () => {

      try {

        const loc = getLocale();

        const isFa = String(loc).toLowerCase() === "fa";

        const html = document.documentElement;

        if (html) {

          html.setAttribute("lang", isFa ? "fa" : "en");

          html.setAttribute("dir", isFa ? "rtl" : "ltr");

        }

        const body = document.body;

        if (body) {

          if (isFa) body.classList.add("rtl");

          else body.classList.remove("rtl");

        }

      } catch {}

    };

    applyDir();

    const onLocale = () => applyDir();

    window.addEventListener("locale-changed", onLocale);

    return () => window.removeEventListener("locale-changed", onLocale);

  }, []);

  return (

    <I18nProvider>

      <ThemeProvider theme={theme}>

        <CssBaseline />

        <BrowserRouter>

          <div

            style={{

              display: "flex",

              flexDirection: "column",

              minHeight: "100vh",

            }}

          >

            <MainMenu />

            <div style={{ flex: 1 }}>

              <Routes>

                <Route path="/" element={<App />} />

                <Route path="/login" element={<Login />} />

                <Route path="/signup" element={<SignUp />} />

                <Route path="/forgot-password" element={<ForgotPassword />} />

                <Route path="/activitys" element={<Activitys />} />

                <Route path="/resources" element={<Resources />} />

                <Route path="/addproject" element={<AddProject />} />

                <Route path="/addactivity" element={<AddActivity />} />

                <Route path="/addresource" element={<AddResource />} />

                <Route path="/projects" element={<Projects />} />

                <Route path="/projects/:id" element={<ProjectDetails />} />

                <Route path="/activitys/:id" element={<ActivityDetails />} />
                <Route path="/activitys/:id/clean" element={<ActivityDetailsClean />} />

                <Route path="/resources/:id" element={<ResourceDetails />} />

                <Route path="/userinput" element={<UserInput />} />

                <Route path="/users" element={<UsersHome />} />

                <Route path="/users/:id" element={<UserDetails />} />

                <Route path="/settings" element={<Settings />} />

                <Route path="/inbox" element={<InboxPage />} />

                <Route path="/network" element={<NetworkPage />} />

                <Route path="/messages" element={<MessagesPage />} />

                <Route path="/posts" element={<Posts />} />

                <Route path="/posts/:id" element={<Posts />} />

                <Route path="/search" element={<SearchPage />} />

                <Route path="/help" element={<HelpCenter />} />

                <Route path="/privacy" element={<PrivacyPolicy />} />

                <Route path="/terms" element={<TermsOfResource />} />

                <Route path="/cookies" element={<CookiePolicy />} />

                <Route path="/documentation" element={<Documentation />} />

                {/* <Route path="/MsB1111111" element={<MsB />} /> */}

                <Route path="/api" element={<APIReference />} />

              </Routes>

            </div>

            <Footer />

          </div>

        </BrowserRouter>

      </ThemeProvider>

    </I18nProvider>

  );

}



const root = ReactDOM.createRoot(document.getElementById("root"));

root.render(<Root />);

