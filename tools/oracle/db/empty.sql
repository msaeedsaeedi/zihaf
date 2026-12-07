-- SPDX-License-Identifier: GPL-2.0-only
-- An empty copy of the tables the legacy engine reads, for the oracle's
-- `guess` mode: with no lexicon every word goes through the guesswork.
CREATE DATABASE empty;
CREATE TABLE empty.exceptions LIKE test.exceptions;
CREATE TABLE empty.mastertable LIKE test.mastertable;
CREATE TABLE empty.plurals LIKE test.plurals;
CREATE TABLE empty.variations LIKE test.variations;
CREATE TABLE empty.unassigned LIKE test.unassigned;
