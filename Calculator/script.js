
const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const historyList = document.getElementById("historyList");
const angleModeButton = document.getElementById("angleMode");

let expression = "";
let lastAnswer = 0;
let memory = 0;
let angleMode = "DEG";
let history = [];

const functions = [
    "asin", "acos", "atan", "sqrt", "abs",
    "sin", "cos", "tan", "log", "ln"
];

function formatNumber(number) {
    if (!Number.isFinite(number)) {
        throw new Error("Math error");
    }

    if (Math.abs(number) < 1e-12) number = 0;

    return Number(number.toPrecision(12)).toString();
}

function tokenize(input) {
    const tokens = [];
    let i = 0;

    while (i < input.length) {
        const remaining = input.slice(i);

        if (/\s/.test(input[i])) {
            i++;
            continue;
        }

        const numberMatch = remaining.match(
            /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i
        );

        if (numberMatch) {
            tokens.push({
                type: "number",
                value: Number(numberMatch[0])
            });
            i += numberMatch[0].length;
            continue;
        }

        const wordMatch = remaining.match(/^[a-z]+/i);

        if (wordMatch) {
            const word = wordMatch[0].toLowerCase();

            if (word === "pi") {
                tokens.push({ type: "number", value: Math.PI });
            } else if (word === "e") {
                tokens.push({ type: "number", value: Math.E });
            } else if (word === "ans") {
                tokens.push({ type: "number", value: lastAnswer });
            } else if (functions.includes(word)) {
                tokens.push({ type: "function", value: word });
            } else {
                throw new Error("Unknown function");
            }

            i += wordMatch[0].length;
            continue;
        }

        const char = input[i];

        if ("+-−×÷*/^()%!".includes(char)) {
            tokens.push({
                type: "symbol",
                value: char
            });
            i++;
            continue;
        }

        throw new Error("Invalid character");
    }

    return tokens;
}

function calculate(input) {
    const tokens = tokenize(input);
    let position = 0;

    function peek() {
        return tokens[position];
    }

    function consume(value) {
        if (peek()?.value === value) {
            position++;
            return true;
        }
        return false;
    }

    function parseExpression() {
        let value = parseTerm();

        while (peek()?.value === "+" || peek()?.value === "-" ||
               peek()?.value === "−") {
            const operator = tokens[position++].value;
            const right = parseTerm();

            value = operator === "+"
                ? value + right
                : value - right;
        }

        return value;
    }

    function parseTerm() {
        let value = parseUnary();

        while (["×", "*", "÷", "/"].includes(peek()?.value)) {
            const operator = tokens[position++].value;
            const right = parseUnary();

            if (operator === "×" || operator === "*") {
                value *= right;
            } else {
                if (right === 0) throw new Error("Cannot divide by zero");
                value /= right;
            }
        }

        return value;
    }

    function parseUnary() {
        if (consume("+")) return parseUnary();

        if (consume("-") || consume("−")) {
            return -parseUnary();
        }

        return parsePower();
    }

    function parsePower() {
        let value = parsePostfix();

        if (consume("^")) {
            value = Math.pow(value, parseUnary());
        }

        return value;
    }

    function parsePostfix() {
        let value = parsePrimary();

        while (true) {
            if (consume("%")) {
                value /= 100;
            } else if (consume("!")) {
                if (!Number.isInteger(value) || value < 0 || value > 170) {
                    throw new Error("Invalid factorial");
                }

                let factorial = 1;
                for (let n = 2; n <= value; n++) {
                    factorial *= n;
                }
                value = factorial;
            } else {
                break;
            }
        }

        return value;
    }

    function parsePrimary() {
        const token = peek();

        if (!token) throw new Error("Incomplete expression");

        if (token.type === "number") {
            position++;
            return token.value;
        }

        if (consume("(")) {
            const value = parseExpression();

            if (!consume(")")) {
                throw new Error("Missing closing bracket");
            }

            return value;
        }

        if (token.type === "function") {
            position++;
            const functionName = token.value;

            if (!consume("(")) {
                throw new Error("Function needs parentheses");
            }

            const argument = parseExpression();

            if (!consume(")")) {
                throw new Error("Missing closing bracket");
            }

            return applyFunction(functionName, argument);
        }

        throw new Error("Invalid expression");
    }

    if (!tokens.length) throw new Error("Empty expression");

    const result = parseExpression();

    if (position !== tokens.length) {
        throw new Error("Invalid expression");
    }

    if (!Number.isFinite(result)) {
        throw new Error("Math error");
    }

    return result;
}

function applyFunction(name, value) {
    const radians = angleMode === "DEG"
        ? value * Math.PI / 180
        : value;

    switch (name) {
        case "sin": return Math.sin(radians);
        case "cos": return Math.cos(radians);
        case "tan":
            if (Math.abs(Math.cos(radians)) < 1e-12) {
                throw new Error("Undefined tangent");
            }
            return Math.tan(radians);

        case "asin":
            if (value < -1 || value > 1) throw new Error("Domain error");
            return angleMode === "DEG"
                ? Math.asin(value) * 180 / Math.PI
                : Math.asin(value);

        case "acos":
            if (value < -1 || value > 1) throw new Error("Domain error");
            return angleMode === "DEG"
                ? Math.acos(value) * 180 / Math.PI
                : Math.acos(value);

        case "atan":
            return angleMode === "DEG"
                ? Math.atan(value) * 180 / Math.PI
                : Math.atan(value);

        case "sqrt":
            if (value < 0) throw new Error("Domain error");
            return Math.sqrt(value);

        case "abs": return Math.abs(value);

        case "log":
            if (value <= 0) throw new Error("Domain error");
            return Math.log10(value);

        case "ln":
            if (value <= 0) throw new Error("Domain error");
            return Math.log(value);

        default:
            throw new Error("Unknown function");
    }
}

function updateDisplay() {
    expressionDisplay.textContent = expression || "0";

    if (!expression) {
        resultDisplay.textContent = "0";
        return;
    }

    try {
        resultDisplay.textContent = formatNumber(calculate(expression));
    } catch {
        resultDisplay.textContent = "—";
    }
}

function appendValue(value) {
    if (value === "±") {
        if (!expression) {
            expression = "-";
        } else {
            expression = `-(${expression})`;
        }
    } else {
        expression += value;
    }

    updateDisplay();
}

function clearAll() {
    expression = "";
    updateDisplay();
}

function backspace() {
    expression = expression.slice(0, -1);
    updateDisplay();
}

function showHistory() {
    historyList.innerHTML = "";

    if (!history.length) {
        historyList.innerHTML = `
            <div class="empty-history">
                <span>⌁</span>
                <p>No calculations yet</p>
                <small>Your results will appear here.</small>
            </div>
        `;
        return;
    }

    history.slice().reverse().forEach(item => {
        const entry = document.createElement("div");
        entry.className = "history-item";

        const expressionText = document.createElement("div");
        expressionText.className = "history-expression";
        expressionText.textContent = item.expression;

        const resultText = document.createElement("div");
        resultText.className = "history-result";
        resultText.textContent = "= " + item.result;

        entry.append(expressionText, resultText);

        entry.addEventListener("click", () => {
            expression = item.expression;
            updateDisplay();
        });

        historyList.appendChild(entry);
    });
}

function solve() {
    if (!expression.trim()) return;

    try {
        const originalExpression = expression;
        const answer = calculate(expression);
        const formattedAnswer = formatNumber(answer);

        lastAnswer = answer;
        resultDisplay.textContent = formattedAnswer;

        history.push({
            expression: originalExpression,
            result: formattedAnswer
        });

        showHistory();

        expression = formattedAnswer;
        expressionDisplay.textContent = originalExpression;

    } catch (error) {
        resultDisplay.textContent = error.message || "Error";
    }
}

document.querySelectorAll("[data-value]").forEach(button => {
    button.addEventListener("click", () => {
        appendValue(button.dataset.value);
    });
});

document.querySelectorAll('[data-action="equals"]').forEach(button => {
    button.addEventListener("click", solve);
});

document.getElementById("clearBtn").addEventListener("click", clearAll);
document.querySelector('[data-action="clear"]').addEventListener("click", clearAll);
document.querySelector('[data-action="backspace"]').addEventListener("click", backspace);

angleModeButton.addEventListener("click", () => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    angleModeButton.textContent = angleMode;
    updateDisplay();
});

document.getElementById("historyClear").addEventListener("click", () => {
    history = [];
    showHistory();
});

document.querySelectorAll("[data-action^='memory-']").forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.action;

        try {
            const currentValue = expression
                ? calculate(expression)
                : lastAnswer;

            if (action === "memory-clear") {
                memory = 0;
            }

            if (action === "memory-recall") {
                appendValue(formatNumber(memory));
            }

            if (action === "memory-store") {
                memory = currentValue;
            }

            if (action === "memory-add") {
                memory += currentValue;
            }

            if (action === "memory-subtract") {
                memory -= currentValue;
            }

        } catch {
            resultDisplay.textContent = "Invalid memory value";
        }
    });
});

document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key;

    if (/^[0-9.]$/.test(key)) {
        appendValue(key);
    } else if (key === "+") {
        appendValue("+");
    } else if (key === "-") {
        appendValue("−");
    } else if (key === "*") {
        appendValue("×");
    } else if (key === "/") {
        event.preventDefault();
        appendValue("÷");
    } else if (key === "^" || key === "(" || key === ")" || key === "%") {
        appendValue(key);
    } else if (key === "Enter" || key === "=") {
        event.preventDefault();
        solve();
    } else if (key === "Backspace") {
        backspace();
    } else if (key === "Escape") {
        clearAll();
    }
});

updateDisplay();
showHistory();
