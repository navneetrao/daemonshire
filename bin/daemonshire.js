#!/usr/bin/env node
import {startServer} from '../server.js'

startServer(process.argv.slice(2))
