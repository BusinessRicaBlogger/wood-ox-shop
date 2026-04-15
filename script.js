// 1. CONFIGURATION
const scriptURL = 'https://script.google.com/macros/s/AKfycbylDoIJseaa2YkhmNHxpdrHTOeXQEgs2MPwYhoT_5Uq5AwVF7Z6sqyt8l4sM-Z4q4sC/exec'; 

let userLocation = "Not provided"; 
let cart = []; // Dito mase-save ang {name, price, quantity}
let total = 0;

// 2. LOCATION FUNCTION
function getLocation() {
    if (!navigator.geolocation) return alert("Hindi supported ang Geolocation.");
    alert("Detecting location... Please wait.");
    navigator.geolocation.getCurrentPosition((position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        userLocation = `https://google.com{lat},${lon}`;
        fetch(`https://openstreetmap.org{lat}&lon=${lon}`)
        .then(res => res.json())
        .then(data => {
            if(data.display_name) {
                document.getElementById('user-address').value = data.display_name;
                alert("📍 Address auto-filled!");
            }
        }).catch(() => alert("📍 Coordinates detected!"));
    }, () => alert("GPS error."));
}

// 3. NAVIGATION
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    const activePage = document.getElementById(pageId);
    if (activePage) activePage.classList.add('active');
}

// 4. CART SYSTEM (WITH QUANTITY)
function addToCart(pName, pPrice) {
    const existingItem = cart.find(item => item.name === pName);
    if (existingItem) {
        existingItem.quantity += 1; // Dagdagan ang dami
    } else {
        cart.push({ name: pName, price: pPrice, quantity: 1 });
    }
    updateCartBadge();
    alert(`${pName} (x${existingItem ? existingItem.quantity : 1}) added to cart!`);
}

function updateCartBadge() {
    const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById('cart-count').innerText = totalQty;
}

// 5. MODAL CONTROL (WITH QUANTITY DISPLAY)
function openModal() {
    if(cart.length === 0) return alert("Walang laman ang cart mo!");
    const modal = document.getElementById('checkout-modal');
    const list = document.getElementById('cart-items-list');
    const totalDisplay = document.getElementById('total-price');
    
    modal.style.display = "block";
    list.innerHTML = ""; 
    total = 0;

    cart.forEach((item) => {
        const itemTotal = item.price * item.quantity;
        list.innerHTML += `
            <div style="display:flex;justify-content:space-between;margin-bottom:8px;border-bottom:1px solid #eee;padding-bottom:5px;">
                <span>${item.name} <b>x${item.quantity}</b></span>
                <b>₱${itemTotal.toLocaleString()}</b>
            </div>`;
        total += itemTotal;
    });
    totalDisplay.innerText = total.toLocaleString();
}

function closeModal() {
    document.getElementById('checkout-modal').style.display = "none";
}

// // 6. CONFIRM PURCHASE (PLACE ORDER)
function confirmPurchase() {
    const name = document.getElementById('user-name').value;
    const address = document.getElementById('user-address').value;
    const payment = document.getElementById('payment-method').value;
    const btn = document.querySelector('.confirm-btn');

    if (!name || !address) return alert("Sagutan ang Pangalan at Address!");

    // Gumawa ng Order ID at Order String
    const orderId = "ORD-" + Math.floor(Math.random() * 100000);
    const orderString = cart.map(item => `${item.name} (x${item.quantity})`).join(", ");

    const data = {
        action: "placeOrder",
        orderId: orderId,
        name: name,
        address: address,
        payment: payment,
        orders: orderString,
        total: total,
        location: userLocation 
    };

    btn.innerText = "PROCESSING...";
    btn.disabled = true;

    // Mag-send sa Google Sheets
    fetch(scriptURL, { 
        method: 'POST', 
        mode: 'no-cors', // Ibalik natin ang no-cors pero itutuloy ang process sa .then
        body: JSON.stringify(data)
    })
    .then(() => {
        // Itutuloy ang pag-save sa history kahit 'no-cors' ang gamit
        processOrderSuccess(orderId, orderString, name);
    })
    .catch((err) => {
        console.error("Error:", err);
        // Backup: Ituloy pa rin ang success UI para sa customer
        processOrderSuccess(orderId, orderString, name);
    })
    .finally(() => {
        btn.innerText = "PLACE ORDER";
        btn.disabled = false;
    });
}

// 7. FUNCTION PARA SA SUCCESSFUL ORDER PROCESS
function processOrderSuccess(orderId, orderString, name) {
    let history = JSON.parse(localStorage.getItem('pinoyShop_history')) || [];
    
    const newOrder = {
        id: orderId,
        items: orderString,
        total: total,
        date: new Date().toLocaleString(),
        status: "PENDING"
    };

    history.unshift(newOrder);
    localStorage.setItem('pinoyShop_history', JSON.stringify(history));
    
    alert(`Salamat, ${name}! Order ID: ${orderId}`);
    
    displayHistory(); // I-refresh ang history sa Home Page
    cart = []; // Burahin ang cart
    document.getElementById('cart-count').innerText = "0"; // I-reset ang badge
    closeModal(); // Isara ang checkout modal
}

// 7. DISPLAY HISTORY & CANCEL
function displayHistory() {
    const historySection = document.getElementById('purchase-history-section');
    const historyList = document.getElementById('history-list');
    const history = JSON.parse(localStorage.getItem('pinoyShop_history')) || [];

    if (history.length > 0) {
        historySection.style.display = "block";
        historyList.innerHTML = history.map(order => {
            const isCancelled = order.status === "CANCELLED";
            return `
            <div id="card-${order.id}" style="border-bottom: 1px solid #eee; padding: 15px 0; opacity: ${isCancelled ? '0.5' : '1'}">
                <p><strong>ID:</strong> ${order.id} | <strong>Status:</strong> ${order.status || 'PENDING'}</p>
                <p><strong>Items:</strong> ${order.items}</p>
                ${!isCancelled ? `<button onclick="cancelOrder('${order.id}')" style="background:red; color:white; border:none; cursor:pointer; padding:5px;">Cancel Order</button>` : '<em>Order Cancelled</em>'}
            </div>`;
        }).join('');
    } else {
        historySection.style.display = "none";
    }
}

function clearHistory() {
    // 1. Magtanong muna sa customer para sigurado
    if (confirm("Sigurado ka bang buburahin ang lahat ng iyong Purchase History?")) {
        
        // 2. Burahin ang 'pinoyShop_history' sa localStorage ng browser
        localStorage.removeItem('pinoyShop_history');
        
        // 3. I-refresh ang display para mawala ang section sa screen
        displayHistory();
        
        alert("History successfully cleared!");
    }
}

function cancelOrder(orderId) {
    if (!confirm("Sigurado ka bang i-ca-cancel ang order na ito sa Google Sheets?")) return;

    // 1. Hanapin ang button para lagyan ng loading state
    const btn = document.querySelector(`#card-${orderId} button`);
    if (btn) {
        btn.innerText = "Cancelling...";
        btn.disabled = true;
    }

    // 2. Ipadala ang utos sa Google Sheets
    fetch(scriptURL, { 
        method: 'POST', 
        mode: 'no-cors', // Mahalaga para sa Google Apps Script requests
        body: JSON.stringify({ 
            action: "cancel", 
            orderId: orderId 
        }) 
    })
    .then(() => {
        // 3. I-update ang Local Storage ng website
        let history = JSON.parse(localStorage.getItem('pinoyShop_history')) || [];
        history = history.map(order => {
            if (order.id === orderId) {
                order.status = "CANCELLED";
            }
            return order;
        });

        localStorage.setItem('pinoyShop_history', JSON.stringify(history));
        
        // 4. I-refresh ang itsura ng History sa screen
        displayHistory(); 
        alert("Order Cancelled! Inalis na rin ito sa Google Sheets.");
    })
    .catch((err) => {
        alert("Nagka-error sa pag-cancel. I-check ang internet.");
        displayHistory(); // I-reset ang button state
    });
}



// 8. DRAGGABLE MODAL LOGIC (No changes needed here)
const modalContent = document.querySelector('.modal-content');
let isDragging = false;
let offsetX, offsetY;

if (modalContent) {
    modalContent.addEventListener('mousedown', (e) => {
        if (['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'SUMMARY'].includes(e.target.tagName)) return;
        isDragging = true;
        offsetX = e.clientX - modalContent.getBoundingClientRect().left;
        offsetY = e.clientY - modalContent.getBoundingClientRect().top;
        modalContent.style.transition = 'none';
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        let x = e.clientX - offsetX;
        let y = e.clientY - offsetY;
        modalContent.style.left = x + 'px';
        modalContent.style.top = y + 'px';
        modalContent.style.transform = 'none'; 
        modalContent.style.position = 'absolute';
    });

    document.addEventListener('mouseup', () => {
        isDragging = false;
    });
}

// 9. INITIALIZE ON LOAD
window.onload = function() {
    displayHistory();
};
