<?php
session_start();
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . '/../Config/conexion.php';

try {
    if (!isset($_SESSION["documento"], $_SESSION["rol"])) {
        http_response_code(401);
        echo json_encode(["success" => false, "message" => "Sesión no iniciada"]);
        exit;
    }

    if (strtolower((string) $_SESSION["rol"]) !== "admin") {
        http_response_code(403);
        echo json_encode(["success" => false, "message" => "Acceso restringido a administradores"]);
        exit;
    }

    $tipo = $_GET["tipo"] ?? "saldos";
    $fechaInicio = $_GET["fechaInicio"] ?? "";
    $fechaFin = $_GET["fechaFin"] ?? "";

    $conexionDB = new Conexion();
    $db = $conexionDB->conectar();

    // Resumen general de préstamos
    $sqlPrestamos = "SELECT COUNT(*) AS totalPrestamos,
                            COALESCE(SUM(valorPrestamo), 0) AS montoTotalPrestamos
                     FROM prestamos";
    $paramsPrestamos = [];
    if ($fechaInicio !== "" && $fechaFin !== "") {
        $sqlPrestamos .= " WHERE fechaPrestamo BETWEEN :inicio AND :fin";
        $paramsPrestamos[":inicio"] = $fechaInicio;
        $paramsPrestamos[":fin"] = $fechaFin;
    }
    $stmtPrestamos = $db->prepare($sqlPrestamos);
    $stmtPrestamos->execute($paramsPrestamos);
    $resPrestamos = $stmtPrestamos->fetch(PDO::FETCH_ASSOC);

    // Total pagado en cuotas
    $sqlPagos = "SELECT COALESCE(SUM(valorCuota), 0) AS totalPagado FROM pagos_cuotas";
    $stmtPagos = $db->prepare($sqlPagos);
    $stmtPagos->execute();
    $totalPagado = (float) $stmtPagos->fetchColumn();

    $saldoPendiente = max((float) ($resPrestamos["montoTotalPrestamos"] ?? 0) - $totalPagado, 0);

    // Resumen de actividades e inscritos
    $sqlActividades = "SELECT COUNT(DISTINCT a.idActividad) AS totalActividades,
                              COUNT(aa.idParticipacion) AS totalInscritos,
                              COALESCE(SUM(a.totalRecaudado), 0) AS totalRecaudado
                       FROM actividades a
                       LEFT JOIN actividades_asociado aa ON aa.idActividad = a.idActividad";
    $paramsAct = [];
    if ($fechaInicio !== "" && $fechaFin !== "") {
        $sqlActividades .= " WHERE a.fechaEvento BETWEEN :inicio AND :fin";
        $paramsAct[":inicio"] = $fechaInicio;
        $paramsAct[":fin"] = $fechaFin;
    }
    $stmtAct = $db->prepare($sqlActividades);
    $stmtAct->execute($paramsAct);
    $resAct = $stmtAct->fetch(PDO::FETCH_ASSOC);

    // Total asociados
    $stmtAsoc = $db->query("SELECT COUNT(*) AS totalAsociados FROM asociados");
    $totalAsociados = (int) $stmtAsoc->fetchColumn();

    $resumen = [
        [
            "concepto" => "Préstamos Registrados",
            "registros" => ((int) ($resPrestamos["totalPrestamos"] ?? 0)) . " Préstamos",
            "monto" => (float) ($resPrestamos["montoTotalPrestamos"] ?? 0),
            "estado" => "Registrado",
            "badge" => "info"
        ],
        [
            "concepto" => "Saldo Pendiente de Préstamos",
            "registros" => "Abonado: $" . number_format($totalPagado, 0, ",", "."),
            "monto" => $saldoPendiente,
            "estado" => $saldoPendiente > 0 ? "Por cobrar" : "Al día",
            "badge" => $saldoPendiente > 0 ? "warning" : "success"
        ],
        [
            "concepto" => "Actividades y Participación",
            "registros" => ((int) ($resAct["totalActividades"] ?? 0)) . " Actividades (" . ((int) ($resAct["totalInscritos"] ?? 0)) . " inscritos)",
            "monto" => (float) ($resAct["totalRecaudado"] ?? 0),
            "estado" => "Activo",
            "badge" => "success"
        ],
        [
            "concepto" => "Asociados en el Club",
            "registros" => $totalAsociados . " Asociados",
            "monto" => null,
            "estado" => "Habilitado",
            "badge" => "success"
        ]
    ];

    $detalle = [];
    if ($tipo === "participacion") {
        $sqlDetalle = "SELECT a.nombreActividad AS titulo,
                              a.fechaEvento AS fecha,
                              a.municipio AS extra1,
                              COUNT(aa.idParticipacion) AS extra2,
                              COALESCE(a.totalRecaudado, 0) AS monto
                       FROM actividades a
                       LEFT JOIN actividades_asociado aa ON aa.idActividad = a.idActividad
                       GROUP BY a.idActividad, a.nombreActividad, a.fechaEvento, a.municipio, a.totalRecaudado
                       ORDER BY a.fechaEvento DESC";
        $stmtDet = $db->query($sqlDetalle);
        $detalle = $stmtDet->fetchAll(PDO::FETCH_ASSOC);
    } elseif ($tipo === "asociados") {
        $sqlDetalle = "SELECT CONCAT(nombres, ' ', apellidos) AS titulo,
                              documento AS fecha,
                              ciudad AS extra1,
                              rol AS extra2,
                              0 AS monto
                       FROM asociados
                       ORDER BY nombres ASC, apellidos ASC";
        $stmtDet = $db->query($sqlDetalle);
        $detalle = $stmtDet->fetchAll(PDO::FETCH_ASSOC);
    } else {
        $sqlDetalle = "SELECT CONCAT(aso.nombres, ' ', aso.apellidos) AS titulo,
                              p.fechaPrestamo AS fecha,
                              CONCAT(p.numeroCuotas, ' cuotas · ', p.tasaInteres, '%') AS extra1,
                              CONCAT('Préstamo #', p.idPrestamo) AS extra2,
                              p.valorPrestamo AS monto
                       FROM prestamos p
                       INNER JOIN asociados aso ON aso.idAsociado = p.idAsociado
                       ORDER BY p.fechaPrestamo DESC, p.idPrestamo DESC";
        $stmtDet = $db->query($sqlDetalle);
        $detalle = $stmtDet->fetchAll(PDO::FETCH_ASSOC);
    }

    echo json_encode([
        "success" => true,
        "tipo" => $tipo,
        "resumen" => $resumen,
        "detalle" => $detalle
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Error al generar reporte: " . $e->getMessage()]);
}