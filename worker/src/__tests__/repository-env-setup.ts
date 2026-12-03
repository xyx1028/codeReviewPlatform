import { TEST_REPOSITORIES } from './repository-catalog.fixture.js'

// Keep production-generated repository catalogs out of isolated unit tests. An integration
// test may explicitly provide its deployment catalog before the test process starts.
if (!process.env.CRP_REPOSITORY_CATALOG_JSON) {
  process.env.CRP_REPOSITORY_CATALOG_JSON = JSON.stringify(TEST_REPOSITORIES)
}
