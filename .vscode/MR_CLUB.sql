-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Versión del servidor:         8.4.3 - MySQL Community Server - GPL
-- SO del servidor:              Win64
-- HeidiSQL Versión:             12.8.0.6908
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;


-- Volcando estructura de base de datos para mr_club
CREATE DATABASE IF NOT EXISTS `mr_club` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `mr_club`;

-- Volcando estructura para tabla mr_club.actividades
CREATE TABLE IF NOT EXISTS `actividades` (
  `idActividad` int NOT NULL AUTO_INCREMENT,
  `nombreActividad` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `fechaEvento` date NOT NULL,
  `municipio` varchar(50) COLLATE utf8mb4_general_ci NOT NULL,
  `totalRecaudado` decimal(12,2) DEFAULT NULL,
  PRIMARY KEY (`idActividad`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- La exportación de datos fue deseleccionada.

-- Volcando estructura para tabla mr_club.actividades_asociado
CREATE TABLE IF NOT EXISTS `actividades_asociado` (
  `idParticipacion` int NOT NULL AUTO_INCREMENT,
  `idAsociado` int NOT NULL,
  `idActividad` int NOT NULL,
  PRIMARY KEY (`idParticipacion`),
  KEY `idAsociado` (`idAsociado`),
  KEY `idActividad` (`idActividad`),
  CONSTRAINT `actividades_asociado_ibfk_1` FOREIGN KEY (`idAsociado`) REFERENCES `asociados` (`idAsociado`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `actividades_asociado_ibfk_2` FOREIGN KEY (`idActividad`) REFERENCES `actividades` (`idActividad`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- La exportación de datos fue deseleccionada.

-- Volcando estructura para tabla mr_club.asociados
CREATE TABLE IF NOT EXISTS `asociados` (
  `idAsociado` int NOT NULL AUTO_INCREMENT,
  `documento` bigint NOT NULL,
  `nombres` varchar(50) COLLATE utf8mb4_general_ci NOT NULL,
  `apellidos` varchar(50) COLLATE utf8mb4_general_ci NOT NULL,
  `fechaNacimiento` date NOT NULL,
  `genero` enum('Masculino','Femenino','Otro') CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `direccionResidencia` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `ciudad` varchar(50) COLLATE utf8mb4_general_ci NOT NULL,
  `telefono` bigint NOT NULL,
  `email` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `contraseña` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `rol` enum('Admin','Asociado') CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Asociado',
  PRIMARY KEY (`idAsociado`),
  UNIQUE KEY `documento` (`documento`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- La exportación de datos fue deseleccionada.

-- Volcando estructura para tabla mr_club.pagos_cuotas
CREATE TABLE IF NOT EXISTS `pagos_cuotas` (
  `idPago` int NOT NULL AUTO_INCREMENT,
  `valorCuota` decimal(12,2) NOT NULL,
  `fechaPago` date NOT NULL,
  `idPrestamo` int NOT NULL,
  PRIMARY KEY (`idPago`),
  KEY `idPrestamo` (`idPrestamo`),
  CONSTRAINT `pagos_cuotas_ibfk_1` FOREIGN KEY (`idPrestamo`) REFERENCES `prestamos` (`idPrestamo`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- La exportación de datos fue deseleccionada.

-- Volcando estructura para tabla mr_club.prestamos
CREATE TABLE IF NOT EXISTS `prestamos` (
  `idPrestamo` int NOT NULL AUTO_INCREMENT,
  `valorPrestamo` decimal(12,2) NOT NULL,
  `tasaInteres` decimal(5,2) NOT NULL,
  `numeroCuotas` int NOT NULL,
  `fechaPrestamo` date NOT NULL,
  `idAsociado` int NOT NULL,
  PRIMARY KEY (`idPrestamo`),
  KEY `idAsociado` (`idAsociado`),
  CONSTRAINT `prestamos_ibfk_1` FOREIGN KEY (`idAsociado`) REFERENCES `asociados` (`idAsociado`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- La exportación de datos fue deseleccionada.

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
