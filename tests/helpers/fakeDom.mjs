function toDataAttribute(property) {
  return `data-${String(property).replace(
    /[A-Z]/g,
    (letter) => `-${letter.toLowerCase()}`,
  )}`;
}

class FakeClassList {
  #tokens = new Set();

  add(...tokens) {
    for (const token of tokens) {
      if (typeof token !== "string" || token.trim() === "") {
        throw new TypeError("Class names must be non-empty strings.");
      }

      this.#tokens.add(token);
    }
  }

  contains(token) {
    return this.#tokens.has(token);
  }

  remove(...tokens) {
    for (const token of tokens) {
      this.#tokens.delete(token);
    }
  }

  replace(tokens) {
    this.#tokens = new Set(
      String(tokens)
        .split(/\s+/)
        .filter(Boolean),
    );
  }

  toString() {
    return [...this.#tokens].join(" ");
  }
}

class FakeElement {
  #attributes = new Map();
  #ownText = "";

  constructor(tagName, namespaceURI = null) {
    this.tagName = tagName.toUpperCase();
    this.localName = tagName.toLowerCase();
    this.namespaceURI = namespaceURI;
    this.children = [];
    this.parentElement = null;
    this.classList = new FakeClassList();
    this.dataset = new Proxy(
      {},
      {
        set: (target, property, value) => {
          const stringValue = String(value);
          target[property] = stringValue;
          this.setAttribute(toDataAttribute(property), stringValue);
          return true;
        },
      },
    );
  }

  get className() {
    return this.classList.toString();
  }

  set className(value) {
    this.classList.replace(value);
  }

  get firstElementChild() {
    return this.children[0] ?? null;
  }

  get lastElementChild() {
    return this.children.at(-1) ?? null;
  }

  get textContent() {
    return (
      this.#ownText +
      this.children.map((child) => child.textContent).join("")
    );
  }

  set textContent(value) {
    for (const child of this.children) {
      child.parentElement = null;
    }

    this.children = [];
    this.#ownText = String(value);
  }

  append(...nodes) {
    for (const node of nodes) {
      if (!(node instanceof FakeElement)) {
        throw new TypeError("Fake DOM append only accepts elements.");
      }

      if (node.parentElement) {
        const siblings = node.parentElement.children;
        siblings.splice(siblings.indexOf(node), 1);
      }

      node.parentElement = this;
      this.children.push(node);
    }
  }

  replaceChildren(...nodes) {
    for (const child of this.children) {
      child.parentElement = null;
    }

    this.children = [];
    this.#ownText = "";
    this.append(...nodes);
  }

  getAttribute(name) {
    return this.#attributes.get(name) ?? null;
  }

  hasAttribute(name) {
    return this.#attributes.has(name);
  }

  removeAttribute(name) {
    this.#attributes.delete(name);
  }

  setAttribute(name, value) {
    this.#attributes.set(name, String(value));
  }
}

export function createFakeDocument() {
  return {
    createElement(tagName) {
      return new FakeElement(tagName);
    },
    createElementNS(namespaceURI, tagName) {
      return new FakeElement(tagName, namespaceURI);
    },
  };
}
