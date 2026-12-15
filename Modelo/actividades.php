<?php

require_once __DIR__ . '/../Config/conexion.php';

class Actividad
{
    private $conexion;

    public function __construct()
    {
        $conexionDB = new Conexion();
        $this->conexion =$conexionDB->conectar();
    }

    public function obtenerIdAsociadoPorDocumento($documento)
    {
        $sql = "SELECT idAsociado FROM asociados WHERE documento = :documento LIMIT 1";
        $consulta = $this->conexion->prepare($sql);
        $consulta->execute([":documento" => $documento]);
        $id =$consulta->fetchColumn();
        return $id !== false ? (int) $id : null;
    }

    public function obtenerActividades($idAsociado = null)
    {
        if ($idAsociado !== null) {$sql = "SELECT a.idActividad,
                           a.nombreActividad,
                           a.fechaEvento,
                           a.municipio,
                           a.totalRecaudado,
                           COUNT(aa_all.idParticipacion) AS totalInscritos,
                           MAX(CASE WHEN aa_yo.idParticipacion IS NOT NULL THEN 1 ELSE 0 END) AS suscrito
                    FROM actividades a
                    LEFT JOIN actividades_asociado aa_all
                           ON aa_all.idActividad = a.idActividad
                    LEFT JOIN actividades_asociado aa_yo
                           ON aa_yo.idActividad = a.idActividad
                          AND aa_yo.idAsociado = :idAsociado
                    GROUP BY a.idActividad, a.nombreActividad, a.fechaEvento, a.municipio, a.totalRecaudado
                    ORDER BY a.idActividad ASC";
            $consulta = $this->conexion->prepare($sql);
            $consulta->execute([":idAsociado" => $idAsociado]);
            return $consulta->fetchAll(PDO::FETCH_ASSOC);
        }

        $sql = "SELECT a.idActividad,
                       a.nombreActividad,
                       a.fechaEvento,
                       a.municipio,
                       a.totalRecaudado,
                       COUNT(aa.idParticipacion) AS totalInscritos,
                       0 AS suscrito
                FROM actividades a
                LEFT JOIN actividades_asociado aa
                       ON aa.idActividad = a.idActividad
                GROUP BY a.idActividad, a.nombreActividad, a.fechaEvento, a.municipio, a.totalRecaudado
                ORDER BY a.idActividad ASC";
        $consulta =$this->conexion->prepare($sql);$consulta->execute();
        return $consulta->fetchAll(PDO::FETCH_ASSOC);
    }

    public function obtenerTotalInscritos()
    {
        $sql = "SELECT COUNT(*) FROM actividades_asociado";
        $consulta =$this->conexion->prepare($sql);$consulta->execute();
        return (int) $consulta->fetchColumn();
    }

    public function obtenerInscritosPorActividad($idActividad)
    {
        $sql = "SELECT aa.idParticipacion,
                       aso.documento,
                       aso.nombres,
                       aso.apellidos,
                       aso.telefono,
                       aso.email
                FROM actividades_asociado aa
                INNER JOIN asociados aso ON aso.idAsociado = aa.idAsociado
                WHERE aa.idActividad = :idActividad
                ORDER BY aso.nombres ASC, aso.apellidos ASC";
        $consulta = $this->conexion->prepare($sql);
        $consulta->execute([":idActividad" => $idActividad]);
        return $consulta->fetchAll(PDO::FETCH_ASSOC);
    }

    public function alternarSuscripcion($idAsociado,$idActividad)
    {
        $sqlBuscar = "SELECT idParticipacion
                      FROM actividades_asociado
                      WHERE idAsociado = :idAsociado AND idActividad = :idActividad
                      LIMIT 1";
        $stmtBuscar =$this->conexion->prepare($sqlBuscar);$stmtBuscar->execute([
            ":idAsociado"  => $idAsociado,
            ":idActividad" => $idActividad,
        ]);
        $idParticipacion =$stmtBuscar->fetchColumn();

        if ($idParticipacion !== false) {$sqlEliminar = "DELETE FROM actividades_asociado WHERE idParticipacion = :idParticipacion";
            $stmtEliminar = $this->conexion->prepare($sqlEliminar);
            $stmtEliminar->execute([":idParticipacion" => (int) $idParticipacion]);
            return [
                "suscrito" => false,
                "message"  => "Inscripción cancelada correctamente",
            ];
        }

        $sqlInsertar = "INSERT INTO actividades_asociado (idAsociado, idActividad)
                        VALUES (:idAsociado, :idActividad)";
        $stmtInsertar =$this->conexion->prepare($sqlInsertar);$stmtInsertar->execute([
            ":idAsociado"  => $idAsociado,
            ":idActividad" => $idActividad,
        ]);
        return [
            "suscrito" => true,
            "message"  => "¡Inscripción registrada exitosamente!",
        ];
    }

    public function guardar($datos)
    {
        $sql = "INSERT INTO actividades (nombreActividad, fechaEvento, municipio, totalRecaudado)
                VALUES (:nombreActividad, :fechaEvento, :municipio, :totalRecaudado)";
        $consulta = $this->conexion->prepare($sql);
        return $consulta->execute([
            ":nombreActividad" => $datos['nombreActividad'],
            ":fechaEvento"     => $datos['fechaEvento'],
            ":municipio"       => $datos['municipio'],
            ":totalRecaudado"  => $datos['totalRecaudado'] ?? null,
        ]);
    }

    public function eliminar($idActividad)
    {
        $sql = "DELETE FROM actividades WHERE idActividad = :idActividad";
        $consulta = $this->conexion->prepare($sql);
        $consulta->execute([':idActividad' =>$idActividad]);
        return $consulta->rowCount() > 0;
    }

    public function editar($datos)
    {
        $sql = "UPDATE actividades
                SET nombreActividad = :nombreActividad,
                    fechaEvento = :fechaEvento,
                    municipio = :municipio,
                    totalRecaudado = :totalRecaudado
                WHERE idActividad = :idActividad";
        $consulta = $this->conexion->prepare($sql);
        $ejecuto =$consulta->execute([
            ":nombreActividad" => $datos['nombreActividad'],
            ":fechaEvento"     => $datos['fechaEvento'],
            ":municipio"       => $datos['municipio'],
            ":totalRecaudado"  => $datos['totalRecaudado'],
            ":idActividad"     => $datos['idActividad'],
        ]);

        if (!$ejecuto) {
            return false;
        }

        if ($consulta->rowCount() > 0) {
            return true;
        }

        $verificar =$this->conexion->prepare("SELECT 1 FROM actividades WHERE idActividad = :idActividad");
        $verificar->execute([':idActividad' =>$datos['idActividad']]);

        return (bool) $verificar->fetchColumn();
    }
}