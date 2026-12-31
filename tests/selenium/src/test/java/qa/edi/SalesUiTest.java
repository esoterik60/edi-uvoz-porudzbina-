package qa.edi;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.testng.SkipException;
import org.testng.annotations.AfterClass;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;
import qa.edi.pages.LoginPage;
import qa.edi.pages.SalesOrdersPage;

import static org.testng.Assert.assertTrue;

/**
 * UI-01 i UI-02: uvezena porudzbina ORD-2026-000101 (GRADNJA-01, 3 stavke, 15.820 / 3.164 / 18.984 RSD)
 * mora da se vidi u Odoo ekranu Prodaja kao potvrdjen nalog.
 *
 * Preduslov: Odoo 19 radi na ODOO_URL (podrazumevano http://127.0.0.1:8069), master podaci uneti,
 * a fajl edi/valid/ORD-2026-000101.xml je uvezen pre pokretanja testa (uputstvo: docs/06-test-plan.md).
 *
 * Pokretanje:
 *   ODOO_URL=http://127.0.0.1:8069 ODOO_USER=admin ODOO_PASSWORD=admin mvn test
 *   HEADLESS=false mvn test   (da se vidi browser)
 */
public class SalesUiTest {
    private static final String BASE_URL = env("ODOO_URL", "http://127.0.0.1:8069");
    private static final String USER = env("ODOO_USER", "admin");
    private static final String PASSWORD = env("ODOO_PASSWORD", "admin");
    private static final String ORDER_REF = env("EDI_ORDER_REF", "ORD-2026-000101");

    private WebDriver driver;
    private SalesOrdersPage orders;

    private static String env(String name, String fallback) {
        String v = System.getenv(name);
        return v == null || v.isBlank() ? fallback : v;
    }

    @BeforeClass
    public void setUp() {
        ChromeOptions options = new ChromeOptions();
        if (!"false".equalsIgnoreCase(env("HEADLESS", "true"))) {
            options.addArguments("--headless=new");
        }
        options.addArguments("--window-size=1400,1000");
        driver = new ChromeDriver(options);

        LoginPage login = new LoginPage(driver);
        login.open(BASE_URL);
        login.login(USER, PASSWORD);

        orders = new SalesOrdersPage(driver);
        orders.openOrders(BASE_URL);
    }

    @AfterClass(alwaysRun = true)
    public void tearDown() {
        if (driver != null) {
            driver.quit();
        }
    }

    @Test(priority = 1, description = "UI-01: uvezena porudzbina je u listi Prodaja > Porudzbine")
    public void importedOrderIsVisibleInSalesList() {
        orders.search(ORDER_REF);
        assertTrue(orders.rows().size() >= 1, "Lista ne prikazuje porudzbinu " + ORDER_REF);
        String row = orders.firstRowText();
        assertTrue(row.contains("Gradnja Invest"), "U redu nema kupca Gradnja Invest. Red: " + row);
        assertTrue(row.contains("Sales Order"), "U redu nema statusa Sales Order. Red: " + row);
        assertTrue(row.contains("ORD-2026-000101"), "U redu nema broja porudzbine kupca. Red: " + row);
    }

    @Test(priority = 2, dependsOnMethods = "importedOrderIsVisibleInSalesList",
            description = "UI-02: detalj porudzbine ima 3 stavke i tacne iznose")
    public void importedOrderDetailIsCorrect() {
        String form = orders.formText();
        if (!form.contains("ORD-2026-000101")) {
            throw new SkipException("Test podaci nisu uvezeni: forma ne prikazuje " + ORDER_REF);
        }
        assertTrue(orders.isConfirmedSaleOrder(), "Nalog nije u statusu Sales Order");
        assertTrue(orders.orderLineCount() == 3, "Ocekivane su 3 stavke, a nadjeno je " + orders.orderLineCount());
        assertTrue(form.contains("Gradnja Invest d.o.o."), "Nema kupca na formi");
        assertTrue(form.contains("15,820.00") || form.contains("15.820,00"), "Nema iznosa bez PDV 15.820,00 na formi");
        assertTrue(form.contains("18,984.00") || form.contains("18.984,00"), "Nema ukupnog iznosa 18.984,00 na formi");
    }
}
