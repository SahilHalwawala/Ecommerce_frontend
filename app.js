// =============================
// CONFIG
// =============================
const API_BASE = "https://api-gateway-prog3350.onrender.com"; // API Gateway


// =============================
// USER HANDLING
// =============================
function getCurrentUserId() {
    return localStorage.getItem("userId") || "";
}

function setCurrentUserId(userId) {
    localStorage.setItem("userId", userId);
}


// =============================
// COMMON HELPERS
// =============================
async function getJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

async function sendRequest(url, options) {
    const res = await fetch(url, options);
    if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `HTTP ${res.status}`);
    }
    return res;
}


// =============================
// LOAD PRODUCTS PAGE
// =============================
async function loadProductsPage() {
    const userIdInput = document.getElementById("userIdInput");
    const loader = document.getElementById("productsLoader");
    const errorBox = document.getElementById("productsError");
    const productList = document.getElementById("productList");

    // Restore user ID
    const savedUser = getCurrentUserId();
    if (savedUser && userIdInput) userIdInput.value = savedUser;

    userIdInput?.addEventListener("change", () => {
        const val = userIdInput.value.trim();
        if (val) setCurrentUserId(val);
    });

    loader.style.display = "block";
    errorBox.style.display = "none";

    try {
        const products = await getJSON(`${API_BASE}/products`);
        loader.style.display = "none";

        for (const p of products) {

            // Fetch stock
            let stock = 0;
            try {
                stock = await getJSON(`${API_BASE}/inventory/${p.id}`);
            } catch (_) {}

            const card = document.createElement("article");
            card.className = "card";

            const img = document.createElement("img");
            img.className = "card-img";
            img.src = p.imageUrl || "https://via.placeholder.com/300";
            img.alt = p.name;

            const body = document.createElement("div");
            body.className = "card-body";

            const title = document.createElement("h3");
            title.className = "card-title";
            title.textContent = p.name;

            const stockText = document.createElement("p");
            stockText.className = "stock-text";
            stockText.textContent = `Stock: ${stock}`;
            stockText.style.opacity = "0.6";

            const price = document.createElement("p");
            price.className = "card-price";
            price.textContent = `$${p.price.toFixed(2)}`;

            const qtyInput = document.createElement("input");
            qtyInput.type = "number";
            qtyInput.min = "1";
            qtyInput.value = "1";
            qtyInput.className = "input-qty";

            const addBtn = document.createElement("button");
            addBtn.className = "btn btn-primary";
            addBtn.textContent = "Add to Cart";

            // DISABLE if out of stock
            if (stock <= 0) {
                addBtn.disabled = true;
                addBtn.textContent = "Out of Stock";
            }

            addBtn.addEventListener("click", async () => {
                const userId = userIdInput.value.trim();
                if (!userId) return alert("Please enter User ID.");

                setCurrentUserId(userId);

                const qty = parseInt(qtyInput.value);
                if (qty <= 0) return alert("Invalid quantity");

                try {
                    await sendRequest(
                        `${API_BASE}/cart/add?userId=${userId}&productId=${p.id}&qty=${qty}`,
                        { method: "POST" }
                    );
                    alert(`${qty} × ${p.name} added to cart.`);
                } catch (err) {
                    alert("Add to cart failed: " + err.message);
                }
            });

            body.appendChild(title);
            body.appendChild(stockText);
            body.appendChild(price);
            body.appendChild(qtyInput);
            body.appendChild(addBtn);

            card.appendChild(img);
            card.appendChild(body);

            productList.appendChild(card);
        }
    } catch (err) {
        loader.style.display = "none";
        errorBox.textContent = "Failed to load products.";
        errorBox.style.display = "block";
    }
}


// =============================
// LOAD CART PAGE
// =============================
async function loadCartPage() {
    const loader = document.getElementById("cartLoader");
    const errorBox = document.getElementById("cartError");
    const emptyBox = document.getElementById("cartEmpty");
    const cartTable = document.getElementById("cartTable");
    const cartBody = document.getElementById("cartTableBody");
    const cartTotal = document.getElementById("cartTotal");
    const checkoutBtn = document.getElementById("checkoutBtn");
    const clearBtn = document.getElementById("clearCartBtn");

    const userId = getCurrentUserId();
    document.getElementById("currentUserLabel").textContent = userId;

    if (!userId) {
        emptyBox.style.display = "block";
        emptyBox.innerHTML = `Set a user ID on <a href="products.html">Products page</a>.`;
        return;
    }

    async function renderCart() {
        loader.style.display = "block";
        errorBox.style.display = "none";
        emptyBox.style.display = "none";
        cartTable.style.display = "none";
        cartBody.innerHTML = "";
        cartTotal.textContent = "$0.00";

        try {
            const items = await getJSON(`${API_BASE}/cart/${userId}`);
            loader.style.display = "none";

            if (items.length === 0) {
                emptyBox.style.display = "block";
                return;
            }

            let total = 0;

            for (const item of items) {
                const product = await getJSON(`${API_BASE}/products/${item.productId}`);
                const price = product.price;
                const sub = price * item.quantity;
                total += sub;

                const tr = document.createElement("tr");

                tr.innerHTML = `
                    <td>
                        <img class="cart-img" src="${product.imageUrl}" />
                        ${product.name}
                    </td>
                    <td>$${price.toFixed(2)}</td>
                    <td>${item.quantity}</td>
                    <td>$${sub.toFixed(2)}</td>
                    <td>
                        <button class="btn btn-danger btn-small remove-btn">Remove</button>
                    </td>
                `;

                tr.querySelector(".remove-btn").addEventListener("click", async () => {
                    await sendRequest(`${API_BASE}/cart/remove/${item.id}`, {
                        method: "DELETE"
                    });
                    await renderCart();
                });

                cartBody.appendChild(tr);
            }

            cartTotal.textContent = `$${total.toFixed(2)}`;
            cartTable.style.display = "table";

        } catch (err) {
            loader.style.display = "none";
            errorBox.style.display = "block";
            errorBox.textContent = "Failed to load cart.";
        }
    }

    // CHECKOUT
    checkoutBtn.addEventListener("click", async () => {
    try {
        const res = await fetch(`${API_BASE}/orders/place/${userId}`, {
            method: "POST"
        });

        const message = await res.text();  // read the delivery message

        if (!res.ok) {
            throw new Error(message);
        }

        alert(message); // show delivery status

        // Clear cart AFTER order is placed
        await sendRequest(`${API_BASE}/cart/clear/${userId}`, {
            method: "DELETE"
        });

        await renderCart();
    } catch (err) {
        alert("Checkout failed: " + err.message);
    }
});

    // CLEAR CART
    clearBtn.addEventListener("click", async () => {
        if (!confirm("Clear entire cart?")) return;

        try {
            await sendRequest(`${API_BASE}/cart/clear/${userId}`, {
                method: "DELETE"
            });

            await renderCart();
        } catch (err) {
            alert("Failed to clear cart.");
        }
    });

    await renderCart();
}


// =============================
// ROUTER
// =============================
document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("productList")) loadProductsPage();
    if (document.getElementById("cartTableBody")) loadCartPage();
});
