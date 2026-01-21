const API_URL = "http://localhost:8080/sentiment";

let myChart = null;

// Registrar el plugin de etiquetas para ver porcentajes
Chart.register(ChartDataLabels);

function updateChart(data) {
    const ctx = document.getElementById('sentimentChart').getContext('2d');
    document.getElementById("dashboardSection").style.display = "block";
    
    const ignored = data.TotalNoProcesados || 0; // Por si el backend lo envÃ­a

    if (myChart) { myChart.destroy(); }

    myChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Positivos', 'Negativos', 'Neutros', 'Ignorados'],
            datasets: [{
                data: [data.totalPositivos, data.totalNegativos, data.totalNeutros, ignored],
                backgroundColor: ['#28a745', '#dc3545', '#007bff', '#ffc107'] // Verde, Rojo, Azul, Amarillo
            }]
        },
        options: {
            plugins: {
                datalabels: {
                    formatter: (value, ctx) => {
                        let sum = 0;
                        let dataArr = ctx.chart.data.datasets[0].data;
                        dataArr.map(data => { sum += data; });
                        let percentage = (value * 100 / sum).toFixed(1) + "%";
                        return value > 0 ? percentage : ''; // Solo muestra si es > 0
                    },
                    color: '#fff',
                    font: { weight: 'bold', size: 14 }
                }
            }
        }
    });

    document.getElementById("totalComentarios").innerHTML = `TOTAL DE COMENTARIOS DEL ARCHIVO csv: ${data.totalComentarios}`;

    document.getElementById("totalSummary").innerHTML = `TOTAL DE COMENTARIOS ANALIZADOS: ${data.totalProcesados}`;
}


//  funciones

// --- 1. ANÃLISIS DE COMENTARIO ÃšNICO ---
function realizarAnalisis() {
    const inputElement = document.getElementById('input-comentario');
    const language = document.getElementById("languageSelect").value;
    const container = document.getElementById('resultado-container');
    const btnNuevo = document.getElementById('btn-nuevo');

    // Limpieza y obtenciÃ³n del valor real
    const textoOriginal = inputElement.value;
    const textoLimpio = textoOriginal.replace(/[!Â¡?Â¿.]+/g, "").trim();

    if (textoLimpio.length < 5) {
        alert("El comentario debe tener al menos 5 caracteres.");
        return;
    }

    // Estado visual inicial
    container.style.display = 'none';
    
    fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textoLimpio, idioma: language }) // Enviamos texto, no el objeto
    })
    .then(res => {
        if (!res.ok) throw new Error('Error en el servidor');
        return res.json();
    })
    .then(data => {
        // Llenar campos con la respuesta
        document.getElementById('texto-comentario').innerText = `"${textoOriginal}"`;
        document.getElementById('valor-confianza').innerText = data.probabilidad + '%';
        
        const badge = document.getElementById('badge-sentimiento');
        badge.innerText = data.prevision.toUpperCase();

        // Ajustar color segÃºn el sentimiento
        badge.className = 'badge ' + (data.prevision === 'positivo' ? 'verde' : 
                          data.prevision === 'negativo' ? 'rojo' : 'amarillo');

        container.style.display = 'block';
        btnNuevo.style.display = 'inline-block';
    })
    .catch(error => {
        console.error("Error:", error);
        alert("No se pudo conectar con el backend.");
    });
}

// --- 2. ANÃLISIS DE ARCHIVO CSV ---
function analyzeCSV() {
    const fileInput = document.getElementById("csv-file"); // ID corregido segÃºn tu HTML
    const language = document.getElementById("csvLanguageSelect").value;

    if (!fileInput.files[0]) {
        alert("Por favor selecciona un archivo CSV");
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        // Corregido el split y el filtro
        const lines = reader.result.split("\n").filter(l => l.trim() !== "");
        const payload = lines.map(l => ({ text: l.trim(), idioma: language }));

        fetch(`${API_URL}/csv`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        })
        .then(res => res.json())
        .then(data => {
            updateChart(data); // Actualiza la grafica
            llenarTablas(data); // Nueva funcion para llenar tus dos tablas
        })
        .catch(err => console.error("Error en CSV:", err));
    };
    reader.readAsText(fileInput.files[0]);
}

// --- 3. FUNCIONES DE APOYO (Tablas y Grafico) ---
function llenarTablas(data) {
    // Nota: Asegurate que tus tablas en HTML tengan IDs diferentes: 'tablaMejores' y 'tablaCriticos'
    const tbodyMejores = document.querySelector("#tablaMejores tbody");
    const tbodyCriticos = document.querySelector("#tablaCriticos tbody");

    if(tbodyMejores) tbodyMejores.innerHTML = "";
    if(tbodyCriticos) tbodyCriticos.innerHTML = "";

    // Llenar Mejores Comentarios
    const mejores = data.Top5 || [];
    mejores.forEach(r => {
        const row = crearFila(r);
        if(tbodyMejores) tbodyMejores.innerHTML += row;
    });

    // Llenar Comentarios CrÃ­ticos
    const criticos = data.comentariosCriticos || [];
    criticos.forEach(r => {
        const row = crearFila(r);
        if(tbodyCriticos) tbodyCriticos.innerHTML += row;
    });
}

function crearFila(r) {
    const esPos = r.prevision.toLowerCase() === 'positivo';
    const statusClass = esPos ? 'status-pos' : 'status-neg';
    const emoji = esPos ? 'ðŸ˜Š' : 'ðŸ˜Ÿ';
    return `<tr>
        <td>${r.texto}</td>
        <td><span class="${statusClass}">${r.prevision}</span></td>
        <td><strong>${(r.probabilidad * 100).toFixed(1)}%</strong></td>
    </tr>`;
}

// --- 4. MODAL Y UTILIDADES ---
function abrirAyuda() {
    document.getElementById('modal-ayuda').style.display = 'block';
}

function cerrarAyuda() {
    document.getElementById('modal-ayuda').style.display = 'none';
}

function resetearInterfaz() {
    document.getElementById('resultado-container').style.display = 'none';
    realizarAnalisis();
}
