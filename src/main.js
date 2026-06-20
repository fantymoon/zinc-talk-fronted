import { createController } from "./app/controllers.js";
import { renderCurrentPage } from "./app/site.js";
import { createInitialState } from "./app/store.js";

const root = document.getElementById("app");
const currentPage = document.body.dataset.page || "landing";
const state = createInitialState(currentPage);

function setState(mutator) {
  mutator(state);
}

function rerender() {
  renderCurrentPage(root, state);
}

const controller = createController({ root, state, setState, rerender });
rerender();
controller.boot();
