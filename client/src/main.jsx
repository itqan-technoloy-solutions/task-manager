import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import store from "./redux/store";
import { applyAccent, applyTheme } from "./utils/theme";

import "./index.css";

// Apply saved appearance before the first paint (no flash of the wrong theme).
applyTheme(store.getState().ui.theme);
applyAccent(store.getState().ui.accent);

ReactDOM.createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>
  </Provider>
);
