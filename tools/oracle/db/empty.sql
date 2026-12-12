-- SPDX-License-Identifier: GPL-2.0-only
-- An empty copy of the tables the legacy engine reads, for the oracle's
-- `guess` mode: with no lexicon every word goes through the guesswork.
-- Runs when the database is first created, and again from scripts/run.ts before
-- `guess`, so an older database volume gets it too.
CREATE DATABASE IF NOT EXISTS empty;
CREATE TABLE IF NOT EXISTS empty.exceptions LIKE test.exceptions;
CREATE TABLE IF NOT EXISTS empty.mastertable LIKE test.mastertable;
CREATE TABLE IF NOT EXISTS empty.plurals LIKE test.plurals;
CREATE TABLE IF NOT EXISTS empty.variations LIKE test.variations;
CREATE TABLE IF NOT EXISTS empty.unassigned LIKE test.unassigned;
