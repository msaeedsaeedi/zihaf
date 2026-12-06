// SPDX-License-Identifier: GPL-2.0-only
// The only stand-in the legacy classes need: the web controller that held
// the connection string. No engine logic lives here.
namespace Aruuz.Controllers
{
    public class TaqtiController
    {
        public static string connectionString =
            System.Environment.GetEnvironmentVariable("ARUUZ_DB")
            ?? "Server=db;port=3306;Database=test;Uid=root;pwd=oracle";
    }
}
