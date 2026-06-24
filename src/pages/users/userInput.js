import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { v4 as uuidv4 } from "uuid";
import { getAPIBaseURL } from "../../utils/config";
import styles from "./UserInput.module.css";

const API_URL = getAPIBaseURL();
const SUGGESTION_LIMIT = 50; // widened to better support larger user sets
const MAX_VISIBLE_ITEMS = 5; // Maximum items to show without scrolling
const ITEM_HEIGHT = 30; // Approximate height of each suggestion item (padding: 6px top+bottom + text height)

const UserInput = ({
  onUserReady,
  onValueChange,
  initialUsername,
  initialEmail,
  inputName = "no-autofill-userinput",
  placeholder = "Username or email",
  allowCreate = false,
  preferNameOnly = false,
  disableNativeSuggestions = true,
  showAllOnFocus = false,
  autoFocus = false,
  matchByNameOnly = false,
  usePortal = true,
  // When true and allowCreate is enabled, automatically create a user by name
  // if the typed name doesn't match any suggestion. No email prompt is shown.
  createIfMissingByName = false,
  // Domain used to generate placeholder emails for created users
  generatedEmailDomain = "a1.local",
}) => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const inputRef = useRef(null);
  const closeTimer = useRef(null);
  const instanceIdRef = useRef(`ui-${Math.random().toString(36).slice(2)}`);
  const listboxId = `${instanceIdRef.current}-listbox`;
  const [popoverRect, setPopoverRect] = useState(null);
  const antiFillName = useMemo(() => {
    return disableNativeSuggestions
      ? `${inputName}-${instanceIdRef.current}`
      : inputName;
  }, [disableNativeSuggestions, inputName]);

  useEffect(() => {
    // Fetch user list on component mount
    const fetchUsers = async () => {
      try {
        const res = await fetch(`${API_URL}/public/users`);
        const data = await res.json();
        setUsers(Array.isArray(data) ? data : []);
      } catch (err) {
        setUsers([]);
      }
    };
    fetchUsers();
  }, []);

  const emailLocalPart = (s) => {
    if (!s || typeof s !== "string") return "";
    const at = s.indexOf("@");
    return at > 0 ? s.slice(0, at) : s;
  };

  const suggestions = useMemo(() => {
    const term = (matchByNameOnly ? username : username || email || "")
      .toLowerCase()
      .trim();
    if (!term) return [];
    const scored = (users || [])
      .map((u) => {
        const uname = String(u.username || "").toLowerCase();
        const fname = String(u.name || "").toLowerCase();
        const mail = String(u.email || "").toLowerCase();
        let score = -1;
        // Prioritize starts-with matches over contains matches
        if (uname.startsWith(term)) score = Math.max(score, 3);
        else if (uname.includes(term)) score = Math.max(score, 1);
        
        if (fname.startsWith(term)) score = Math.max(score, 2);
        else if (fname.includes(term)) score = Math.max(score, 0.5);
        
        if (!matchByNameOnly && mail.startsWith(term)) score = Math.max(score, 1);
        else if (!matchByNameOnly && mail.includes(term)) score = Math.max(score, 0.5);
        
        return { u, score };
      })
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, SUGGESTION_LIMIT).map((x) => x.u);
  }, [username, email, users, matchByNameOnly]);

  // Prefill from props when provided, without fighting user typing
  useEffect(() => {
    if (touched) return; // don't overwrite once user has typed
    let matched = null;
    let preset = "";
    if (initialUsername && initialUsername !== username) {
      preset = initialUsername;
      matched =
        users.find((u) => u.username === initialUsername) ||
        users.find(
          (u) => (u.email || "").toLowerCase() === initialUsername.toLowerCase()
        );
    }
    if (!matched && initialEmail && initialEmail !== email) {
      // When preferNameOnly, avoid showing local-part fallback
      if (!preferNameOnly) {
        // prefer local-part of email for display instead of full email
        preset = preset || emailLocalPart(initialEmail);
      }
      matched = users.find(
        (u) => (u.email || "").toLowerCase() === initialEmail.toLowerCase()
      );
    }
    if (preset) setUsername(preset);
    if (matched) {
      setIsNewUser(false);
      onUserReady && onUserReady(matched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUsername, initialEmail, users]);

  const handleUsernameChange = (e) => {
    setUsername(e.target.value);
    if (onValueChange) onValueChange(e.target.value);
    setTouched(true);
    setIsNewUser(false);
    setEmail("");
    // Only open suggestions if user is typing (not when programmatically set)
    if (e.target.value.length > 0) {
      setOpen(true);
      setActiveIdx(0);
    }
  };

  const handleCheckUser = () => {
    if (!username && !email) return;
    let user = null;
    if (username) {
      user =
        users.find((u) => u.username === username) ||
        users.find(
          (u) => (u.email || "").toLowerCase() === username.toLowerCase()
        );
    }
    if (!user && email) {
      user = users.find(
        (u) => (u.email || "").toLowerCase() === email.toLowerCase()
      );
    }
    if (!user) {
      if (allowCreate && createIfMissingByName && username.trim()) {
        // Auto-create user by name (no email prompt)
        createUserByName(username.trim());
      } else {
        setIsNewUser(!!allowCreate);
      }
    } else {
      setIsNewUser(false);
      onUserReady && onUserReady(user);
    }
  };

  // Mutual exclusivity across instances via a simple focus event
  useEffect(() => {
    const onAnyFocus = (e) => {
      if (e.detail && e.detail.id !== instanceIdRef.current) setOpen(false);
    };
    window.addEventListener("userinput:focus", onAnyFocus);
    return () => window.removeEventListener("userinput:focus", onAnyFocus);
  }, []);

  const openExclusive = () => {
    setOpen(true);
    setActiveIdx(0);
    window.dispatchEvent(
      new CustomEvent("userinput:focus", {
        detail: { id: instanceIdRef.current },
      })
    );
    // compute initial rect for portal
    if (usePortal && inputRef.current) {
      const r = inputRef.current.getBoundingClientRect();
      setPopoverRect({ top: r.top + r.height, left: r.left, width: r.width });
    }
  };

  const handleKeyDown = (e) => {
    if (!open) return;
    const termEmpty = !(username || email || "").trim();
    const list =
      showAllOnFocus && termEmpty
        ? (users || []).slice(0, SUGGESTION_LIMIT)
        : suggestions || [];
    const maxIdx = list.length - 1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((p) => (p < maxIdx ? p + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((p) => (p > 0 ? p - 1 : maxIdx));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (list.length > 0 && activeIdx >= 0) {
        const u = list[activeIdx];
        const val =
          u?.name || u?.username || emailLocalPart(u?.email || "") || "";
        if (val) setUsername(val);
        if (val && onValueChange) onValueChange(val);
        setOpen(false);
        setActiveIdx(-1);
        // Selected an existing user — ensure we are not in 'new user' mode
        setIsNewUser(false);
        onUserReady && onUserReady(u);
        // Remove focus from input to prevent reopening suggestions
        if (inputRef.current) {
          inputRef.current.blur();
        }
      } else {
        handleCheckUser();
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const handleBlur = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    // Close suggestions, then run a check to see if the typed value matches an existing user.
    // If not found and creation is allowed, the component will show the create-new-user UI.
    closeTimer.current = setTimeout(() => {
      setOpen(false);
      handleCheckUser();
    }, 120);
  };

  // Keep portal popover positioned on scroll/resize
  useEffect(() => {
    if (!usePortal || !open) return;
    const updateRect = () => {
      if (inputRef.current) {
        const r = inputRef.current.getBoundingClientRect();
        setPopoverRect({ top: r.top + r.height, left: r.left, width: r.width });
      }
    };
    updateRect();
    window.addEventListener("scroll", updateRect, true);
    window.addEventListener("resize", updateRect);
    return () => {
      window.removeEventListener("scroll", updateRect, true);
      window.removeEventListener("resize", updateRect);
    };
  }, [usePortal, open]);

  const slugify = (s) =>
    String(s || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "") // strip accents
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();

  const createUserByName = async (nameStr) => {
    const base = slugify(nameStr) || "user";
    const rand = Math.random().toString(36).slice(2, 6);
    const genEmail = `${base}+${rand}@${generatedEmailDomain}`;
    setLoading(true);
    try {
      const payload = {
        id: uuidv4(),
        name: nameStr,
        username: nameStr,
        email: genEmail,
        password: "",
        role: "user",
        createdAt: new Date().toISOString(),
      };
      const res = await fetch(`${API_URL}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setIsNewUser(false);
        onUserReady && onUserReady(data.user || payload);
        setUsers((prev) => [...prev, data.user || payload]);
      } else {
        alert(data.error || "Error creating user");
      }
    } catch (err) {
      alert("Error connecting to server");
    }
    setLoading(false);
  };

  const handleCreateUser = async () => {
    if (createIfMissingByName) {
      if (!username) return;
      return createUserByName(username.trim());
    }
    if (!username || !email) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: Date.now().toString(),
          username,
          email,
          password: "",
          role: "user",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsNewUser(false);
        onUserReady && onUserReady(data.user);
        setUsers((prev) => [...prev, data.user]);
      } else {
        alert(data.error || "Error creating user");
      }
    } catch (err) {
      alert("Error connecting to server");
    }
    setLoading(false);
  };

  return (
    <div className={styles.wrapper}>
      <form autoComplete="off">
        <input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={username}
          name={antiFillName}
          autoComplete="new-password"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          inputMode="text"
          disabled={loading}
          className={styles.input}
          autoFocus={autoFocus}
          onFocus={openExclusive}
          onChange={handleUsernameChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={
            open && activeIdx >= 0 ? `${listboxId}-opt-${activeIdx}` : undefined
          }
          aria-label="User"
        />
      </form>
      {open && ((suggestions || []).length > 0 || (showAllOnFocus && (users || []).length > 0)) && (
        (() => {
          const termEmpty = !(username || email || "").trim();
          let list = suggestions || [];
          if (showAllOnFocus) {
            if (termEmpty || list.length === 0) {
              list = (users || []).slice(0, SUGGESTION_LIMIT);
            }
          }
          const itemCount = Math.min(list.length, MAX_VISIBLE_ITEMS);
          const dynamicHeight = itemCount * ITEM_HEIGHT;
          const content = (
            <div
              className={usePortal ? styles.portalPopover : styles.suggestPopover}
              role="listbox"
              id={listboxId}
              onMouseDown={(e) => e.preventDefault()}
              style={
                usePortal
                  ? {
                      position: "fixed",
                      top: popoverRect?.top ?? 0,
                      left: popoverRect?.left ?? 0,
                      width: popoverRect?.width ?? undefined,
                      maxHeight: `${dynamicHeight}px`,
                      minHeight:
                        itemCount > 0 ? `${Math.min(itemCount, 1) * ITEM_HEIGHT}px` : "auto",
                      zIndex: 1000,
                    }
                  : {
                      maxHeight: `${dynamicHeight}px`,
                      minHeight:
                        itemCount > 0 ? `${Math.min(itemCount, 1) * ITEM_HEIGHT}px` : "auto",
                    }
              }
            >
              {list.map((u, idx) => {
                const label = matchByNameOnly
                  ? u.name || u.username || "-"
                  : u.name || u.username || emailLocalPart(u.email || "") || "-";
                const isActive = idx === activeIdx;
                return (
                  <div
                    key={u.id || label || idx}
                    role="option"
                    id={`${listboxId}-opt-${idx}`}
                    aria-selected={isActive}
                    className={
                      isActive
                        ? `${styles.suggestItem} ${styles.suggestItemActive}`
                        : styles.suggestItem
                    }
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const val = matchByNameOnly
                        ? u?.name || u?.username || ""
                        : u?.name || u?.username || emailLocalPart(u?.email || "") || "";
                      if (val) setUsername(val);
                      if (val && onValueChange) onValueChange(val);
                      setOpen(false);
                      setActiveIdx(-1);
                      setIsNewUser(false);
                      onUserReady && onUserReady(u);
                      if (inputRef.current) {
                        inputRef.current.blur();
                      }
                    }}
                  >
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
          );
          return usePortal ? ReactDOM.createPortal(content, document.body) : content;
        })()
      )}

      {allowCreate && isNewUser && !createIfMissingByName && (
        <div className={styles.createBox}>
          <p>New user! Please enter the email:</p>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            autoComplete="off"
          />
          <button onClick={handleCreateUser} disabled={loading || !email}>
            Register new user
          </button>
        </div>
      )}
    </div>
  );
};

export default UserInput;
